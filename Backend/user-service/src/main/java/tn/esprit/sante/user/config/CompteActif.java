package tn.esprit.sante.user.config;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Lazy;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import tn.esprit.sante.user.entities.StatutCompte;
import tn.esprit.sante.user.repositories.UserRepository;

/**
 * Un compte suspendu garde un jeton Keycloak valide : il est refuse ici, quel que soit son role, meme pour GET /me.
 * Les autres services lisent /me pour connaitre la personne connectee : ce refus les protege aussi.
 */
@Component
public class CompteActif implements HandlerInterceptor, WebMvcConfigurer {

    private final UserRepository utilisateurs;

    public CompteActif(@Lazy UserRepository utilisateurs) { this.utilisateurs = utilisateurs; }

    @Override
    public void addInterceptors(InterceptorRegistry registry) { registry.addInterceptor(this).addPathPatterns("/api/**"); }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if (SecurityContextHolder.getContext().getAuthentication() instanceof JwtAuthenticationToken connexion) {
            String email = connexion.getToken().getClaimAsString("email");
            if (email != null && utilisateurs.findByEmail(email.trim().toLowerCase())
                    .filter(u -> u.getStatut() != StatutCompte.ACTIF).isPresent())
                throw new AccessDeniedException("Compte suspendu");
        }
        return true;
    }
}
