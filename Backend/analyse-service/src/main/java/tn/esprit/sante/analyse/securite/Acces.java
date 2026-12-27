package tn.esprit.sante.analyse.securite;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import tn.esprit.sante.analyse.clients.UserClient;
import tn.esprit.sante.analyse.dto.UserDto;

/** Un patient ne lit que ses propres resultats. Le role a deja ete verifie par {@link SecurityConfig}. */
@Component
public class Acces {

    private final UserClient utilisateurs;

    public Acces(UserClient utilisateurs) { this.utilisateurs = utilisateurs; }

    /** userId null = les resultats de tous les patients : administration seulement. */
    public void lireResultats(Long userId) {
        if (a("ADMIN") || (a("MEDECIN") && userId != null)) return;
        UserDto moi = a("PATIENT") ? utilisateurs.moi() : null;
        if (userId == null || moi == null || !"ACTIF".equals(moi.statut()) || !userId.equals(moi.id()))
            throw new AccessDeniedException("Ces resultats appartiennent a un autre patient");
    }

    private static boolean a(String role) {
        Authentication connexion = SecurityContextHolder.getContext().getAuthentication();
        return connexion != null && connexion.getAuthorities().stream().anyMatch(x -> x.getAuthority().equals("ROLE_" + role));
    }
}
