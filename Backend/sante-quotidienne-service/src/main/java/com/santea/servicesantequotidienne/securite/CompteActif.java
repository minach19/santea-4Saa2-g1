package com.santea.servicesantequotidienne.securite;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Lazy;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Un compte suspendu dans SANTEA garde un jeton Keycloak valide : il est refuse ici, avant chaque demande et pour tous
 * les roles. Les adresses ouvertes sans connexion ne sont pas concernees.
 */
@Component
public class CompteActif implements HandlerInterceptor, WebMvcConfigurer {

    private final Acces acces;

    public CompteActif(@Lazy Acces acces) { this.acces = acces; }

    @Override
    public void addInterceptors(InterceptorRegistry registry) { registry.addInterceptor(this).addPathPatterns("/api/**"); }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if (SecurityContextHolder.getContext().getAuthentication() instanceof JwtAuthenticationToken) acces.compteActif();
        return true;
    }
}
