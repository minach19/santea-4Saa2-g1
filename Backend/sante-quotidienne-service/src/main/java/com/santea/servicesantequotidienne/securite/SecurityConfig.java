package com.santea.servicesantequotidienne.securite;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.web.SecurityFilterChain;

import java.util.Collection;
import java.util.List;
import java.util.Map;

/**
 * Chaque requete porte un jeton Keycloak du realm santea, dont la signature, l'emetteur et l'expiration sont verifies.
 * Ici : qui peut appeler quoi selon son role. {@link Acces} verifie ensuite a qui appartiennent les donnees.
 * Les messages RabbitMQ ne passent pas par ces regles.
 */
@Configuration
public class SecurityConfig {

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http.csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers("/actuator/health/**", "/actuator/info", "/error").permitAll()
                        // Catalogue commun de symptomes : lu par tous les comptes, modifie par l'administration
                        .requestMatchers(HttpMethod.GET, "/api/symptomes/**").authenticated()
                        .requestMatchers("/api/symptomes/**").hasRole("ADMIN")
                        // Suivi d'un patient : lu par lui et par ses soignants, ecrit par lui seul
                        .requestMatchers(HttpMethod.GET, "/api/journees/user/**").hasAnyRole("PATIENT", "MEDECIN", "NUTRITIONNISTE", "ADMIN")
                        .requestMatchers("/api/journees/**", "/api/symptomes-quotidiens/**").hasRole("PATIENT")
                        .anyRequest().denyAll())
                .oauth2ResourceServer(oauth -> oauth.jwt(jwt -> jwt.jwtAuthenticationConverter(SecurityConfig::rolesDuRealm)));
        return http.build();
    }

    /** Roles de realm Keycloak (realm_access.roles) : ROLE_PATIENT, ROLE_MEDECIN... */
    static AbstractAuthenticationToken rolesDuRealm(Jwt jwt) {
        Map<String, Object> realmAccess = jwt.getClaimAsMap("realm_access");
        Object roles = realmAccess == null ? null : realmAccess.get("roles");
        List<GrantedAuthority> autorites = roles instanceof Collection<?> liste
                ? liste.stream().map(r -> (GrantedAuthority) new SimpleGrantedAuthority("ROLE_" + r)).toList() : List.of();
        return new JwtAuthenticationToken(jwt, autorites, jwt.getSubject());
    }
}
