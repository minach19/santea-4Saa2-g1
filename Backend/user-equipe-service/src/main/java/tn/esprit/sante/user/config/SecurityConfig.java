
package tn.esprit.sante.user.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.convert.converter.Converter;
import org.springframework.http.HttpMethod;

import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.web.SecurityFilterChain;

import java.util.Collection;
import java.util.List;
import java.util.Map;

@Configuration
public class SecurityConfig {

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http)
            throws Exception {

        http
                .csrf(csrf -> csrf.disable())

                .sessionManagement(s ->
                        s.sessionCreationPolicy(SessionCreationPolicy.STATELESS)
                )

                .authorizeHttpRequests(auth -> auth

                        // Requêtes OPTIONS
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()

                        // Swagger et Actuator
                        .requestMatchers(
                                "/swagger-ui.html",
                                "/swagger-ui/**",
                                "/v3/api-docs/**",
                                "/actuator/**"
                        ).permitAll()

                        // Vérification utilisateur
                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/users/*/verification",
                                "/api/users/*/permissions/**"
                        ).permitAll()

                        // Liste des utilisateurs : temporairement ouverte
                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/users"
                        ).permitAll()

                        // Statistiques : ADMIN seulement
                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/users/statistiques"
                        ).hasRole("ADMIN")

                        // Back-office : ADMIN seulement
                        .requestMatchers(HttpMethod.POST, "/api/users/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/users/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PATCH, "/api/users/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/users/**").hasRole("ADMIN")

                        // Les autres requêtes nécessitent une authentification
                        .anyRequest().authenticated()
                )

                .oauth2ResourceServer(oauth ->
                        oauth.jwt(jwt ->
                                jwt.jwtAuthenticationConverter(keycloakConverter())
                        )
                );

        return http.build();
    }

    private Converter<Jwt, AbstractAuthenticationToken> keycloakConverter() {

        return jwt -> {

            Map<String, Object> realmAccess =
                    jwt.getClaimAsMap("realm_access");

            Collection<?> roles = realmAccess == null
                    ? List.of()
                    : (Collection<?>) realmAccess.getOrDefault("roles", List.of());

            List<GrantedAuthority> authorities = roles.stream()
                    .map(r -> (GrantedAuthority)
                            new SimpleGrantedAuthority("ROLE_" + r))
                    .toList();

            return new JwtAuthenticationToken(
                    jwt,
                    authorities,
                    jwt.getClaimAsString("preferred_username")
            );
        };
    }
}
