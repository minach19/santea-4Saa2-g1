package tn.esprit.sante.analyse.securite;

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
                        .requestMatchers("/actuator/**", "/error", "/swagger-ui.html", "/swagger-ui/**", "/v3/api-docs/**").permitAll()
                        // Resultats : lus par le patient et ses medecins, ecrits par ses medecins
                        .requestMatchers(HttpMethod.GET, "/api/analyses/*/resultats-analyses").hasRole("MEDECIN")
                        .requestMatchers(HttpMethod.GET, "/api/resultats-analyses/**").hasAnyRole("PATIENT", "MEDECIN")
                        // Catalogue commun d'analyses : lu par les patients, tenu par les medecins
                        .requestMatchers(HttpMethod.GET, "/api/analyses/**").hasAnyRole("PATIENT", "MEDECIN")
                        .requestMatchers("/api/analyses/**", "/api/resultats-analyses/**").hasRole("MEDECIN")
                        // Toujours limites a l'utilisateur connecte, par leurs controleurs
                        .requestMatchers("/api/notifications/**", "/api/bilans/**").authenticated()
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
