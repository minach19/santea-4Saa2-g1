package org.example.coaching.config;

import feign.FeignException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.example.coaching.client.UserClient;
import org.example.coaching.exception.UserServiceIndisponibleException;
import org.springframework.context.annotation.Lazy;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Un compte suspendu garde un jeton Keycloak valide : il est refuse ici, avant chaque demande et pour tous les roles.
 * User Service fait foi : il repond 403 a GET /api/users/me pour un compte suspendu. S'il est injoignable : 503.
 */
@Component
public class CompteActif implements HandlerInterceptor, WebMvcConfigurer {

    private final UserClient utilisateurs;

    public CompteActif(@Lazy UserClient utilisateurs) { this.utilisateurs = utilisateurs; }

    @Override
    public void addInterceptors(InterceptorRegistry registry) { registry.addInterceptor(this).addPathPatterns("/api/**"); }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if (SecurityContextHolder.getContext().getAuthentication() instanceof JwtAuthenticationToken connexion) {
            try {
                utilisateurs.moi("Bearer " + connexion.getToken().getTokenValue());
            } catch (FeignException.FeignClientException e) {
                throw new AccessDeniedException("Compte suspendu ou sans profil", e);
            } catch (FeignException e) {
                throw new UserServiceIndisponibleException(e);
            }
        }
        return true;
    }
}
