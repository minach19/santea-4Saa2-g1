package com.santea.servicesantequotidienne.googlehealth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.santea.servicesantequotidienne.client.UserClient;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.util.UriComponentsBuilder;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.*;
import java.util.*;

@Service
public class GoogleHealthService {
    static final String ACTIVITY_SCOPE = "https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly";
    static final String SCOPES = ACTIVITY_SCOPE;
    private static final String OAUTH = "https://oauth2.googleapis.com";
    private final GoogleHealthConnectionRepository connections;
    private final GoogleHealthOAuthStateRepository states;
    private final GoogleHealthDailyDataRepository dailyData;
    private final UserClient users;
    private final RestClient http = RestClient.create();
    private final ObjectMapper json = new ObjectMapper();
    private final SecureRandom random = new SecureRandom();
    private final String clientId, clientSecret, redirectUri, frontendUrl, apiBase, encryptionKey;
    private final boolean enabled;

    public GoogleHealthService(GoogleHealthConnectionRepository connections, GoogleHealthOAuthStateRepository states,
            GoogleHealthDailyDataRepository dailyData, UserClient users,
            @Value("${app.google-health.enabled:false}") boolean enabled,
            @Value("${app.google-health.client-id:}") String clientId,
            @Value("${app.google-health.client-secret:}") String clientSecret,
            @Value("${app.google-health.redirect-uri:}") String redirectUri,
            @Value("${app.frontend-url:http://localhost:4201}") String frontendUrl,
            @Value("${app.google-health.api-base-url:https://health.googleapis.com/v4}") String apiBase,
            @Value("${app.google-health.encryption-key:}") String encryptionKey) {
        this.connections = connections; this.states = states; this.dailyData = dailyData; this.users = users;
        this.enabled = enabled; this.clientId = clientId; this.clientSecret = clientSecret;
        this.redirectUri = redirectUri; this.frontendUrl = frontendUrl; this.apiBase = apiBase;
        this.encryptionKey = encryptionKey;
    }

    public String authorizationUrl(Jwt jwt, String authorization) {
        requireConfigured();
        Long patientId = patientId(jwt, authorization);
        String state = randomState();
        states.save(new GoogleHealthOAuthState(state, patientId, Instant.now()));
        return UriComponentsBuilder.fromUriString("https://accounts.google.com/o/oauth2/v2/auth")
                .queryParam("client_id", clientId).queryParam("redirect_uri", redirectUri)
                .queryParam("response_type", "code").queryParam("scope", SCOPES)
                .queryParam("access_type", "offline").queryParam("prompt", "consent")
                .queryParam("include_granted_scopes", "true").queryParam("state", state)
                .build().encode().toUriString();
    }

    public String callback(String code, String state, String error) {
        requireConfigured();
        if (state == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "État OAuth manquant");
        GoogleHealthOAuthState pending = states.findById(state)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "État OAuth invalide ou expiré"));
        if (states.consumeOnce(state, Instant.now().minus(Duration.ofMinutes(10))) != 1)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "État OAuth expiré");
        if (error != null) return frontendUrl + "/patient/health-tracking?googleHealth=denied";
        if (code == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Code OAuth manquant");

        JsonNode token = exchangeCode(code);
        String access = text(token, "access_token");
        String refresh = text(token, "refresh_token");
        if (access == null) throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Google n'a pas retourné de jeton d'accès");
        if (!hasScope(text(token, "scope"), ACTIVITY_SCOPE)) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Google Health activity permission is required; reconnect Google Health");

        JsonNode identity = googleGet("/users/me/identity", access);
        String healthUserId = text(identity, "healthUserId");
        if (healthUserId == null || healthUserId.isBlank())
            throw new ResponseStatusException(HttpStatus.PRECONDITION_FAILED, "Ce compte Google n'est pas associé à Google Health");

        GoogleHealthConnection connection = connections.findByPatientId(pending.getPatientId()).orElse(null);
        if (refresh == null && connection == null)
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Google n'a pas fourni de refresh token; relancez le consentement");
        if (connection == null) connection = new GoogleHealthConnection(pending.getPatientId(), healthUserId,
                encrypt(refresh), encrypt(access), expiry(token));
        else {
            connection.setHealthUserId(healthUserId);
            connection.setAccessTokenCiphertext(encrypt(access)); connection.setAccessTokenExpiresAt(expiry(token));
            if (refresh != null) connection.setRefreshTokenCiphertext(encrypt(refresh));
        }
        connections.save(connection);
        return frontendUrl + "/patient/health-tracking?googleHealth=connected";
    }

    public boolean connected(Long patientId) { return connections.findByPatientId(patientId).isPresent(); }

    public List<Map<String, Object>> synchronize(Long patientId, LocalDate start, LocalDate end) {
        if (start.isAfter(end) || Duration.between(start.atStartOfDay(), end.plusDays(1).atStartOfDay()).toDays() > 90)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Période invalide (90 jours maximum)");
        GoogleHealthConnection connection = connections.findByPatientId(patientId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, "Compte Google Health non connecté"));
        String token = validAccessToken(connection);
        syncRollups(patientId, token, "steps", "steps", "countSum", "steps", start, end, 90, 90, 1d);

        Map<LocalDate, Map<String, Object>> byDate = new TreeMap<>();
        for (GoogleHealthDailyData daily : dailyData.findByPatientIdAndDateBetweenOrderByDateAsc(patientId, start, end)) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("date", daily.getDate().toString()); item.put("steps", daily.getSteps());
            if (item.get("steps") != null)
                byDate.put(daily.getDate(), item);
        }
        connection.setLastSyncedAt(Instant.now()); connections.save(connection);
        return new ArrayList<>(byDate.values());
    }

    private void syncRollups(Long patientId, String token, String dataType, String valueField, String sumField,
            String metric, LocalDate start, LocalDate end, int maxDays, int pageSize, double divisor) {
        for (LocalDate from = start; !from.isAfter(end);) {
            LocalDate through = from.plusDays(maxDays - 1L).isBefore(end) ? from.plusDays(maxDays - 1L) : end;
            String pageToken = null;
            do {
                Map<String, Object> request = new LinkedHashMap<>();
                request.put("range", Map.of("start", Map.of("date", date(from)), "end", Map.of("date", date(through.plusDays(1)))));
                request.put("windowSizeDays", 1); request.put("pageSize", pageSize);
                if (pageToken != null) request.put("pageToken", pageToken);
                JsonNode response = postRollup(patientId, token, dataType, request);
                JsonNode points = response == null ? null : response.path("rollupDataPoints");
                if (points != null && points.isArray()) for (JsonNode point : points) {
                    LocalDate day = civilDate(point.path("civilStartTime").path("date"));
                    JsonNode value = point.path(valueField).path(sumField);
                    if (day == null || day.isBefore(from) || day.isAfter(through) || value.isMissingNode() || value.isNull()) continue;
                    double normalized = value.isNumber() ? value.asDouble() / divisor : Double.parseDouble(value.asText()) / divisor;
                    persistMetric(patientId, day, metric, normalized);
                }
                pageToken = response == null ? null : response.path("nextPageToken").asText(null);
            } while (pageToken != null && !pageToken.isBlank());
            from = through.plusDays(1);
        }
    }

    private JsonNode postRollup(Long patientId, String token, String dataType, Map<String, Object> request) {
        try {
            return http.post().uri(apiBase + "/users/me/dataTypes/" + dataType + "/dataPoints:dailyRollUp")
                    .header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON)
                    .body(request).retrieve().body(JsonNode.class);
        } catch (RestClientResponseException e) {
            throw googleReadError(patientId, e, dataType);
        }
    }

    private ResponseStatusException googleReadError(Long patientId, RestClientResponseException e, String metric) {
        if (e.getStatusCode().value() == 401 || e.getStatusCode().value() == 412) {
            connections.deleteByPatientId(patientId);
            return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Autorisation Google Health expirée ou compte non associé");
        }
        if (e.getStatusCode().value() == 403)
            return new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès Google Health manquant pour " + metric + "; reconnectez le compte et acceptez le scope demandé");
        return new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Lecture Google Health impossible pour " + metric + " (HTTP " + e.getStatusCode().value() + ")");
    }

    private void persistMetric(Long patientId, LocalDate day, String metric, double value) {
        GoogleHealthDailyData daily = dailyData.findByPatientIdAndDate(patientId, day)
                .orElseGet(() -> new GoogleHealthDailyData(patientId, day));
        switch (metric) {
            case "steps" -> daily.setSteps((int) Math.round(value));
            default -> throw new IllegalArgumentException("Métrique Google Health inconnue");
        }
        dailyData.save(daily);
    }

    @Transactional
    public void disconnect(Long patientId) {
        connections.findByPatientId(patientId).ifPresent(c -> {
            try { http.post().uri(OAUTH + "/revoke").contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form("token", decrypt(c.getRefreshTokenCiphertext()))).retrieve().toBodilessEntity(); }
            catch (Exception ignored) { /* Local disconnection still removes credentials. */ }
        });
        connections.deleteByPatientId(patientId);
    }

    public Instant lastSyncedAt(Long patientId) { return connections.findByPatientId(patientId).map(GoogleHealthConnection::getLastSyncedAt).orElse(null); }

    public List<Map<String, Object>> storedHistory(Long patientId, LocalDate start, LocalDate end) {
        if (start.isAfter(end) || Duration.between(start.atStartOfDay(), end.plusDays(1).atStartOfDay()).toDays() > 90)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Période invalide (90 jours maximum)");
        Map<LocalDate, Map<String, Object>> stored = new TreeMap<>();
        dailyData.findByPatientIdAndDateBetweenOrderByDateAsc(patientId, start, end).forEach(d -> {
                    Map<String, Object> item = new LinkedHashMap<>(); item.put("date", d.getDate().toString());
                    item.put("steps", d.getSteps());
                    stored.put(d.getDate(), item);
                });
        List<Map<String, Object>> history = new ArrayList<>();
        for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) {
            Map<String, Object> item = stored.get(d);
            if (item != null) history.add(item);
        }
        return history;
    }

    public Long patientId(Jwt jwt, String authorization) {
        String email = jwt.getClaimAsString("email");
        if (email == null || email.isBlank()) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "E-mail absent du jeton Keycloak");
        Map<String, Object> user = users.rechercherParEmail(email, authorization);
        if (!"PATIENT".equals(String.valueOf(user.get("role")))) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Réservé aux patients");
        Object id = user.get("id");
        if (!(id instanceof Number n)) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Profil patient introuvable");
        return n.longValue();
    }
    private void requireConfigured() {
        if (!enabled || clientId.isBlank() || clientSecret.isBlank() || encryptionKey.isBlank())
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Intégration Google Health non configurée côté serveur");
    }
    private String validAccessToken(GoogleHealthConnection c) {
        requireConfigured();
        if (c.getAccessTokenExpiresAt() != null && c.getAccessTokenExpiresAt().isAfter(Instant.now().plusSeconds(60)))
            return decrypt(c.getAccessTokenCiphertext());
        JsonNode tokens;
        try {
            tokens = postForm(OAUTH + "/token", form("client_id", clientId, "client_secret", clientSecret,
                    "refresh_token", decrypt(c.getRefreshTokenCiphertext()), "grant_type", "refresh_token"));
        } catch (ResponseStatusException e) {
            connections.deleteByPatientId(c.getPatientId());
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Autorisation Google révoquée ou expirée; reconnectez le compte");
        }
        String access = text(tokens, "access_token");
        if (access == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Autorisation Google révoquée ou expirée");
        c.setAccessTokenCiphertext(encrypt(access)); c.setAccessTokenExpiresAt(expiry(tokens)); connections.save(c);
        return access;
    }
    private JsonNode exchangeCode(String code) { return postForm(OAUTH + "/token", form("code", code, "client_id", clientId,
            "client_secret", clientSecret, "redirect_uri", redirectUri, "grant_type", "authorization_code")); }
    private JsonNode postForm(String url, MultiValueMap<String, String> form) {
        try { return http.post().uri(url).contentType(MediaType.APPLICATION_FORM_URLENCODED).body(form).retrieve().body(JsonNode.class); }
        catch (RestClientResponseException e) { throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Échec OAuth Google (HTTP " + e.getStatusCode().value() + ")"); }
    }
    private JsonNode googleGet(String path, String access) {
        try { return http.get().uri(apiBase + path).header("Authorization", "Bearer " + access).retrieve().body(JsonNode.class); }
        catch (RestClientResponseException e) {
            if (e.getStatusCode().value() == 412) throw new ResponseStatusException(HttpStatus.PRECONDITION_FAILED, "Compte Google non associé à Google Health");
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Vérification du compte Google Health impossible");
        }
    }
    private String encrypt(String value) {
        try {
            byte[] key = Base64.getDecoder().decode(encryptionKey);
            if (key.length != 32) throw new IllegalStateException("La clé d'encryption doit contenir 32 octets base64");
            byte[] iv = new byte[12]; random.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, iv));
            byte[] encrypted = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
            byte[] result = new byte[iv.length + encrypted.length]; System.arraycopy(iv, 0, result, 0, iv.length); System.arraycopy(encrypted, 0, result, iv.length, encrypted.length);
            return Base64.getEncoder().encodeToString(result);
        } catch (Exception e) { throw new IllegalStateException("Chiffrement du jeton impossible", e); }
    }
    private String decrypt(String value) {
        try {
            byte[] all = Base64.getDecoder().decode(value), iv = Arrays.copyOfRange(all, 0, 12), encrypted = Arrays.copyOfRange(all, 12, all.length);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.DECRYPT_MODE,
                    new SecretKeySpec(Base64.getDecoder().decode(encryptionKey), "AES"), new GCMParameterSpec(128, iv));
            return new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8);
        } catch (Exception e) { throw new IllegalStateException("Déchiffrement du jeton impossible", e); }
    }
    private static MultiValueMap<String,String> form(String... pairs) {
        LinkedMultiValueMap<String,String> map = new LinkedMultiValueMap<>();
        for (int i=0;i<pairs.length;i+=2) map.add(pairs[i], pairs[i+1]); return map;
    }
    private static Instant expiry(JsonNode node) { return Instant.now().plusSeconds(Math.max(0, node.path("expires_in").asLong(3600))); }
    private static String text(JsonNode node, String field) { JsonNode value=node==null?null:node.get(field); return value==null||value.isNull()?null:value.asText(); }
    private static boolean hasScope(String scope, String expected) { return scope != null && Arrays.asList(scope.split("\\s+")).contains(expected); }
    private static String randomState() { byte[] bytes = new byte[32]; new SecureRandom().nextBytes(bytes); return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes); }
    private static Map<String,Integer> date(LocalDate d) { return Map.of("year",d.getYear(),"month",d.getMonthValue(),"day",d.getDayOfMonth()); }
    private static LocalDate civilDate(JsonNode date) {
        if (date == null || !date.hasNonNull("year") || !date.hasNonNull("month") || !date.hasNonNull("day")) return null;
        return LocalDate.of(date.path("year").asInt(), date.path("month").asInt(), date.path("day").asInt());
    }
}
