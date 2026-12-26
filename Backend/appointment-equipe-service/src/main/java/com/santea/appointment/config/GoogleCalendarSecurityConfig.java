package com.santea.appointment.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
public class GoogleCalendarSecurityConfig {

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        return http
                .csrf(csrf -> csrf.disable())
                .cors(cors -> { })
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/rendezvous/google-calendar/callback"
                        ).permitAll()
                        .requestMatchers(
                                "/api/rendezvous/google-calendar/**"
                        ).authenticated()
                        .requestMatchers(
                                HttpMethod.PUT,
                                "/api/rendezvous/*"
                        ).authenticated()
                        .requestMatchers(
                                HttpMethod.PATCH,
                                "/api/rendezvous/*",
                                "/api/rendezvous/*/annuler",
                                "/api/rendezvous/*/confirmer"
                        ).authenticated()
                        .requestMatchers(
                                HttpMethod.DELETE,
                                "/api/rendezvous/*"
                        ).authenticated()
                        .requestMatchers(
                                "/actuator/health",
                                "/actuator/info",
                                "/swagger-ui/**",
                                "/v3/api-docs/**"
                        ).permitAll()
                        .anyRequest().permitAll())
                .oauth2ResourceServer(oauth -> oauth.jwt(jwt -> { }))
                .build();
    }
}
