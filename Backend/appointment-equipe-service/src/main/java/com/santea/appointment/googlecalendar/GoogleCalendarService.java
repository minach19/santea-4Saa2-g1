package com.santea.appointment.googlecalendar;

import tools.jackson.databind.JsonNode;
import com.santea.appointment.client.UserClient;
import com.santea.appointment.model.RendezVous;
import feign.FeignException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriComponentsBuilder;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Arrays;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

@Service
public class GoogleCalendarService {

    private static final String OAUTH_BASE = "https://oauth2.googleapis.com";
    private static final String CALENDAR_EVENTS_URL =
            "https://www.googleapis.com/calendar/v3/calendars/primary/events";
    private static final String CALENDAR_SCOPE =
            "https://www.googleapis.com/auth/calendar.events";
    private static final Duration STATE_LIFETIME = Duration.ofMinutes(10);

    private final GoogleCalendarConnectionRepository connections;
    private final GoogleCalendarOAuthStateRepository states;
    private final MongoTemplate mongoTemplate;
    private final UserClient users;
    private final RestClient http = RestClient.create();
    private final SecureRandom random = new SecureRandom();
    private final boolean enabled;
    private final String clientId;
    private final String clientSecret;
    private final String redirectUri;
    private final String encryptionKey;
    private final ZoneId timeZone;
    private final int durationMinutes;

    public GoogleCalendarService(
            GoogleCalendarConnectionRepository connections,
            GoogleCalendarOAuthStateRepository states,
            MongoTemplate mongoTemplate,
            UserClient users,
            @Value("${app.google-calendar.enabled:true}") boolean enabled,
            @Value("${app.google-calendar.client-id:}") String clientId,
            @Value("${app.google-calendar.client-secret:}") String clientSecret,
            @Value("${app.google-calendar.redirect-uri:}") String redirectUri,
            @Value("${app.google-calendar.encryption-key:}") String encryptionKey,
            @Value("${app.google-calendar.time-zone:Africa/Tunis}") String timeZone,
            @Value("${app.google-calendar.duration-minutes:30}") int durationMinutes
    ) {
        this.connections = connections;
        this.states = states;
        this.mongoTemplate = mongoTemplate;
        this.users = users;
        this.enabled = enabled;
        this.clientId = clientId;
        this.clientSecret = clientSecret;
        this.redirectUri = redirectUri;
        this.encryptionKey = encryptionKey;
        this.timeZone = ZoneId.of(timeZone);
        if (durationMinutes < 1 || durationMinutes > 480) {
            throw new IllegalArgumentException(
                    "La durée d'un rendez-vous doit être comprise entre 1 et 480 minutes"
            );
        }
        this.durationMinutes = durationMinutes;
    }

    public String authorizationUrl(Jwt jwt, String authorization) {
        requireConfigured();
        Long patientId = patientId(jwt, authorization);
        Instant now = Instant.now();
        states.deleteByCreatedAtBefore(now.minus(STATE_LIFETIME));

        String state = randomState();
        states.save(new GoogleCalendarOAuthState(state, patientId, now));

        return UriComponentsBuilder
                .fromUriString("https://accounts.google.com/o/oauth2/v2/auth")
                .queryParam("client_id", clientId)
                .queryParam("redirect_uri", redirectUri)
                .queryParam("response_type", "code")
                .queryParam("scope", CALENDAR_SCOPE)
                .queryParam("access_type", "offline")
                .queryParam("prompt", "consent")
                .queryParam("include_granted_scopes", "true")
                .queryParam("state", state)
                .build()
                .encode()
                .toUriString();
    }

    public String callback(String code, String state, String error) {
        requireConfigured();
        if (!StringUtils.hasText(state)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "État OAuth manquant"
            );
        }

        GoogleCalendarOAuthState pending = mongoTemplate.findAndRemove(
                Query.query(
                        Criteria.where("_id").is(state)
                                .and("createdAt").gte(
                                        Instant.now().minus(STATE_LIFETIME)
                                )
                ),
                GoogleCalendarOAuthState.class
        );
        if (pending == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "État OAuth invalide ou expiré"
            );
        }
        if (StringUtils.hasText(error)) {
            return "denied";
        }
        if (!StringUtils.hasText(code)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Code OAuth manquant"
            );
        }

        JsonNode token = exchangeCode(code);
        String accessToken = text(token, "access_token");
        String refreshToken = text(token, "refresh_token");
        if (!StringUtils.hasText(accessToken)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Google n'a pas retourné de jeton d'accès"
            );
        }
        if (!hasScope(text(token, "scope"), CALENDAR_SCOPE)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Autorisez l'accès aux événements Google Calendar puis reconnectez le compte"
            );
        }

        Optional<GoogleCalendarConnection> existing =
                connections.findById(pending.getPatientId());
        if (!StringUtils.hasText(refreshToken) && existing.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Google n'a pas fourni de jeton de renouvellement; relancez le consentement"
            );
        }

        GoogleCalendarConnection connection = existing.orElseGet(
                () -> new GoogleCalendarConnection(
                        pending.getPatientId(),
                        encrypt(refreshToken),
                        Instant.now()
                )
        );
        if (StringUtils.hasText(refreshToken)) {
            connection.setRefreshTokenCiphertext(encrypt(refreshToken));
        }
        connection.setConnectedAt(Instant.now());
        connections.save(connection);
        return "connected";
    }

    public boolean connected(Long patientId) {
        return connections.existsById(patientId);
    }

    public boolean disconnect(Long patientId) {
        Optional<GoogleCalendarConnection> existing =
                connections.findById(patientId);
        if (existing.isEmpty()) {
            return true;
        }

        boolean revoked = false;
        if (isConfigured()) {
            try {
                http.post()
                        .uri(OAUTH_BASE + "/revoke")
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .body(form(
                                "token",
                                decrypt(existing.get().getRefreshTokenCiphertext())
                        ))
                        .retrieve()
                        .toBodilessEntity();
                revoked = true;
            } catch (RestClientResponseException exception) {
                revoked = exception.getStatusCode().value() == 400
                        || exception.getStatusCode().value() == 401;
            } catch (
                    ResourceAccessException
                    | IllegalStateException
                    | ResponseStatusException exception
            ) {
                revoked = false;
            }
        }

        connections.deleteById(patientId);
        return revoked;
    }

    public boolean synchronizeEvent(RendezVous rendezVous) {
        Optional<GoogleCalendarConnection> connection =
                connections.findById(patientId(rendezVous));
        if (connection.isEmpty()) {
            return false;
        }

        String accessToken = accessToken(connection.get());
        if (!StringUtils.hasText(rendezVous.getGoogleCalendarEventId())) {
            rendezVous.setGoogleCalendarEventId(
                    createEvent(rendezVous, accessToken)
            );
            return true;
        }

        try {
            http.put()
                    .uri(
                            CALENDAR_EVENTS_URL + "/{eventId}",
                            rendezVous.getGoogleCalendarEventId()
                    )
                    .header("Authorization", "Bearer " + accessToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(eventBody(rendezVous))
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientResponseException exception) {
            if (exception.getStatusCode().value() == 404) {
                rendezVous.setGoogleCalendarEventId(
                        createEvent(rendezVous, accessToken)
                );
                return true;
            }
            throw calendarError(patientId(rendezVous), exception);
        } catch (RestClientException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Google Calendar est indisponible"
            );
        }
        return true;
    }

    public boolean deleteEventIfConnected(RendezVous rendezVous) {
        String eventId = rendezVous.getGoogleCalendarEventId();
        if (!StringUtils.hasText(eventId)) {
            return true;
        }

        Optional<GoogleCalendarConnection> connection =
                connections.findById(patientId(rendezVous));
        if (connection.isEmpty()) {
            return false;
        }

        String accessToken = accessToken(connection.get());
        try {
            http.delete()
                    .uri(CALENDAR_EVENTS_URL + "/{eventId}", eventId)
                    .header("Authorization", "Bearer " + accessToken)
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientResponseException exception) {
            if (exception.getStatusCode().value() != 404) {
                throw calendarError(patientId(rendezVous), exception);
            }
        } catch (RestClientException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Google Calendar est indisponible"
            );
        }
        return true;
    }

    public Long patientId(Jwt jwt, String authorization) {
        if (jwt == null || !StringUtils.hasText(authorization)) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authentification Keycloak requise"
            );
        }

        String email = jwt.getClaimAsString("email");
        if (!StringUtils.hasText(email)) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "E-mail absent du jeton Keycloak"
            );
        }

        Map<String, Object> user;
        try {
            user = users.rechercherParEmail(email, authorization);
        } catch (FeignException exception) {
            if (exception.status() == 401 || exception.status() == 403) {
                throw new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Impossible de vérifier le compte patient"
                );
            }
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "User Service est indisponible"
            );
        }

        if (user == null) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Profil patient introuvable"
            );
        }
        if (!isPatientRole(user.get("role")) && !hasPatientRole(jwt)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "La connexion Google Calendar est réservée aux patients"
            );
        }
        Object id = user.get("id");
        if (!(id instanceof Number number)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Profil patient introuvable"
            );
        }
        return number.longValue();
    }

    private static boolean isPatientRole(Object role) {
        if (role == null) {
            return false;
        }
        String normalized = String.valueOf(role).trim().toUpperCase(java.util.Locale.ROOT);
        return "PATIENT".equals(normalized) || "ROLE_PATIENT".equals(normalized);
    }

    private static boolean hasPatientRole(Jwt jwt) {
        Map<String, Object> realmAccess = jwt.getClaimAsMap("realm_access");
        if (realmAccess == null) {
            return false;
        }
        Object roles = realmAccess.get("roles");
        if (!(roles instanceof Iterable<?> iterable)) {
            return false;
        }
        for (Object role : iterable) {
            if (isPatientRole(role)) {
                return true;
            }
        }
        return false;
    }

    private String createEvent(RendezVous rendezVous, String accessToken) {
        try {
            JsonNode event = http.post()
                    .uri(CALENDAR_EVENTS_URL)
                    .header("Authorization", "Bearer " + accessToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(eventBody(rendezVous))
                    .retrieve()
                    .body(JsonNode.class);
            String eventId = text(event, "id");
            if (!StringUtils.hasText(eventId)) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "Google Calendar n'a pas retourné l'identifiant de l'événement"
                );
            }
            return eventId;
        } catch (RestClientResponseException exception) {
            throw calendarError(patientId(rendezVous), exception);
        } catch (RestClientException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Google Calendar est indisponible"
            );
        }
    }

    private String accessToken(GoogleCalendarConnection connection) {
        requireConfigured();
        JsonNode tokens;
        try {
            tokens = http.post()
                    .uri(OAUTH_BASE + "/token")
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form(
                            "client_id", clientId,
                            "client_secret", clientSecret,
                            "refresh_token", decrypt(
                                    connection.getRefreshTokenCiphertext()
                            ),
                            "grant_type", "refresh_token"
                    ))
                    .retrieve()
                    .body(JsonNode.class);
        } catch (RestClientResponseException exception) {
            if (exception.getStatusCode().value() == 400
                    || exception.getStatusCode().value() == 401) {
                connections.deleteById(connection.getPatientId());
                throw new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Autorisation Google expirée; reconnectez le compte"
                );
            }
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Le jeton Google n'a pas pu être renouvelé"
            );
        } catch (RestClientException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Le service OAuth Google est indisponible"
            );
        }

        String token = text(tokens, "access_token");
        if (!StringUtils.hasText(token)) {
            connections.deleteById(connection.getPatientId());
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Autorisation Google expirée; reconnectez le compte"
            );
        }
        return token;
    }

    private JsonNode exchangeCode(String code) {
        try {
            return http.post()
                    .uri(OAUTH_BASE + "/token")
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form(
                            "code", code,
                            "client_id", clientId,
                            "client_secret", clientSecret,
                            "redirect_uri", redirectUri,
                            "grant_type", "authorization_code"
                    ))
                    .retrieve()
                    .body(JsonNode.class);
        } catch (RestClientResponseException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "L'échange du code OAuth Google a échoué"
            );
        } catch (RestClientException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Le service OAuth Google est indisponible"
            );
        }
    }

    private ResponseStatusException calendarError(
            Long patientId,
            RestClientResponseException exception
    ) {
        int status = exception.getStatusCode().value();
        if (status == 401) {
            connections.deleteById(patientId);
            return new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Autorisation Google expirée; reconnectez le compte"
            );
        }
        if (status == 403) {
            return new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "L'accès Google Calendar a été refusé; reconnectez le compte"
            );
        }
        return new ResponseStatusException(
                HttpStatus.BAD_GATEWAY,
                "La synchronisation Google Calendar a échoué (HTTP "
                        + status + ")"
        );
    }

    private Map<String, Object> eventBody(RendezVous rendezVous) {
        LocalDateTime start = LocalDateTime.of(
                LocalDate.parse(rendezVous.getDateRendezVous()),
                LocalTime.parse(rendezVous.getHeureDebut())
        );
        ZonedDateTime startInZone = start.atZone(timeZone);
        ZonedDateTime endInZone = startInZone.plusMinutes(durationMinutes);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("summary", "Rendez-vous SANTEA");
        body.put("description", rendezVous.getMotif());
        body.put("start", calendarTime(startInZone));
        body.put("end", calendarTime(endInZone));
        return body;
    }

    private Map<String, String> calendarTime(ZonedDateTime dateTime) {
        return Map.of(
                "dateTime", DateTimeFormatter.ISO_OFFSET_DATE_TIME.format(dateTime),
                "timeZone", timeZone.getId()
        );
    }

    private void requireConfigured() {
        if (!isConfigured()) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Configurez les identifiants OAuth Google Calendar et la clé de chiffrement"
            );
        }
        encryptionKeyBytes();
    }

    private boolean isConfigured() {
        return enabled
                && StringUtils.hasText(clientId)
                && StringUtils.hasText(clientSecret)
                && StringUtils.hasText(redirectUri)
                && StringUtils.hasText(encryptionKey);
    }

    private byte[] encryptionKeyBytes() {
        try {
            byte[] key = Base64.getDecoder().decode(encryptionKey);
            if (key.length != 32) {
                throw new IllegalArgumentException();
            }
            return key;
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "GOOGLE_CALENDAR_ENCRYPTION_KEY doit être une clé base64 de 32 octets"
            );
        }
    }

    private String encrypt(String value) {
        try {
            byte[] iv = new byte[12];
            random.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(
                    Cipher.ENCRYPT_MODE,
                    new SecretKeySpec(encryptionKeyBytes(), "AES"),
                    new GCMParameterSpec(128, iv)
            );
            byte[] encrypted = cipher.doFinal(
                    value.getBytes(StandardCharsets.UTF_8)
            );
            byte[] result = new byte[iv.length + encrypted.length];
            System.arraycopy(iv, 0, result, 0, iv.length);
            System.arraycopy(encrypted, 0, result, iv.length, encrypted.length);
            return Base64.getEncoder().encodeToString(result);
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException(
                    "Le jeton Google n'a pas pu être chiffré",
                    exception
            );
        }
    }

    private String decrypt(String value) {
        try {
            byte[] encryptedValue = Base64.getDecoder().decode(value);
            byte[] iv = Arrays.copyOfRange(encryptedValue, 0, 12);
            byte[] ciphertext = Arrays.copyOfRange(
                    encryptedValue,
                    12,
                    encryptedValue.length
            );
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(
                    Cipher.DECRYPT_MODE,
                    new SecretKeySpec(encryptionKeyBytes(), "AES"),
                    new GCMParameterSpec(128, iv)
            );
            return new String(
                    cipher.doFinal(ciphertext),
                    StandardCharsets.UTF_8
            );
        } catch (GeneralSecurityException | IllegalArgumentException exception) {
            throw new IllegalStateException(
                    "Le jeton Google enregistré n'a pas pu être déchiffré",
                    exception
            );
        }
    }

    private boolean hasScope(String scopes, String expected) {
        return !StringUtils.hasText(scopes)
                || Arrays.asList(scopes.split("\\s+")).contains(expected);
    }

    private String randomState() {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static Long patientId(RendezVous rendezVous) {
        try {
            return Long.valueOf(rendezVous.getPatientId());
        } catch (NumberFormatException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Identifiant du patient invalide"
            );
        }
    }

    private static String text(JsonNode node, String field) {
        JsonNode value = node == null ? null : node.get(field);
        return value == null || value.isNull() ? null : value.asText();
    }

    private static MultiValueMap<String, String> form(String... pairs) {
        LinkedMultiValueMap<String, String> form =
                new LinkedMultiValueMap<>();
        for (int i = 0; i < pairs.length; i += 2) {
            form.add(pairs[i], pairs[i + 1]);
        }
        return form;
    }
}
