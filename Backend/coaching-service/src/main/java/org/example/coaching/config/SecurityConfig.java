package org.example.coaching.config;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.convert.converter.Converter;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.AccessDeniedHandler;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.util.Collection;
import java.util.List;
import java.util.Map;

/**
 * Securite de Coaching : API reservee aux jetons Keycloak valides du realm santea.
 * <ul>
 *   <li>Authentification : signature (cles publiques du realm), emetteur et expiration verifies par
 *       Spring Security a partir de spring.security.oauth2.resourceserver.jwt.issuer-uri.</li>
 *   <li>Autorisation : /api/coaching/** reserve aux roles de realm COACH et ADMIN
 *       (claim realm_access.roles, comme dans User Service), sauf /mes-programmes, reserve au role PATIENT.</li>
 *   <li>Publics : /actuator/health et /actuator/info (supervision), requetes OPTIONS (CORS).</li>
 * </ul>
 * Aucune session : chaque requete porte son jeton. Les ecoutes RabbitMQ ne passent pas par ces filtres.
 */
@Configuration
public class SecurityConfig {

    static final String ROLE_COACH = "COACH";
    static final String ROLE_ADMIN = "ADMIN";
    static final String ROLE_NUTRITIONNISTE = "NUTRITIONNISTE";
    static final String ROLE_PATIENT = "PATIENT";

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http, JsonMapper jsonMapper) throws Exception {
        AuthenticationEntryPoint nonAuthentifie = (request, response, e) ->
                ecrire(response, jsonMapper, HttpStatus.UNAUTHORIZED, "Authentification requise",
                        aJeton(request)
                                ? "Le jeton fourni est invalide ou expire."
                                : "Un jeton Bearer est requis pour acceder a cette ressource.",
                        aJeton(request) ? "Bearer error=\"invalid_token\"" : "Bearer");
        AccessDeniedHandler refuse = (request, response, e) ->
                ecrire(response, jsonMapper, HttpStatus.FORBIDDEN, "Acces refuse",
                        "Votre role ne permet pas d'acceder a cette ressource.",
                        "Bearer error=\"insufficient_scope\"");

        http
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers("/actuator/health", "/actuator/health/**", "/actuator/info").permitAll()
                        .requestMatchers("/error").permitAll()
                        // Lecture des objectifs sportifs d'un patient par Nutrition (nutritionniste connecte)
                        .requestMatchers(HttpMethod.GET, "/api/coaching/patients/*/objectifs")
                                .hasAnyRole(ROLE_COACH, ROLE_ADMIN, ROLE_NUTRITIONNISTE)
                        // Le patient lit seulement ses propres programmes
                        .requestMatchers(HttpMethod.GET, "/api/coaching/mes-programmes").hasRole(ROLE_PATIENT)
                        .requestMatchers("/api/coaching/**").hasAnyRole(ROLE_COACH, ROLE_ADMIN)
                        .anyRequest().authenticated())
                .oauth2ResourceServer(oauth -> oauth
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(rolesDuRealm()))
                        .authenticationEntryPoint(nonAuthentifie)
                        .accessDeniedHandler(refuse))
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint(nonAuthentifie)
                        .accessDeniedHandler(refuse));
        return http.build();
    }

    /** Roles de realm Keycloak (realm_access.roles) -> ROLE_COACH, ROLE_ADMIN... Les roles de client sont ignores. */
    static Converter<Jwt, AbstractAuthenticationToken> rolesDuRealm() {
        return jwt -> {
            Map<String, Object> realmAccess = jwt.getClaimAsMap("realm_access");
            Object roles = realmAccess == null ? null : realmAccess.get("roles");
            List<GrantedAuthority> autorites = roles instanceof Collection<?> liste
                    ? liste.stream()
                        .filter(String.class::isInstance)
                        .map(r -> (GrantedAuthority) new SimpleGrantedAuthority("ROLE_" + r))
                        .toList()
                    : List.of();
            return new JwtAuthenticationToken(jwt, autorites, jwt.getSubject());
        };
    }

    private static boolean aJeton(HttpServletRequest request) {
        String entete = request.getHeader(HttpHeaders.AUTHORIZATION);
        return entete != null && entete.regionMatches(true, 0, "Bearer ", 0, 7);
    }

    /** Reponse ProblemDetail sans detail technique (ni raison du rejet du jeton, ni nom d'utilisateur). */
    private static void ecrire(HttpServletResponse response, JsonMapper jsonMapper, HttpStatus statut,
                               String titre, String detail, String wwwAuthenticate) throws IOException {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(statut, detail);
        problem.setTitle(titre);
        response.setStatus(statut.value());
        response.setHeader(HttpHeaders.WWW_AUTHENTICATE, wwwAuthenticate);
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        jsonMapper.writeValue(response.getOutputStream(), problem);
    }
}
