package com.santea.pharmacy;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Lazy;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** Refuse un compte suspendu avant chaque demande, meme administrateur : son jeton Keycloak reste valide. */
@Component
public class CompteActif implements HandlerInterceptor, WebMvcConfigurer {

    private final UserClient utilisateurs;

    public CompteActif(@Lazy UserClient utilisateurs) { this.utilisateurs = utilisateurs; }

    @Override
    public void addInterceptors(InterceptorRegistry registry) { registry.addInterceptor(this).addPathPatterns("/api/**"); }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        utilisateurs.verifierCompteActif();
        return true;
    }
}
