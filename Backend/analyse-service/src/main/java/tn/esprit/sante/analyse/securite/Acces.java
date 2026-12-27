package tn.esprit.sante.analyse.securite;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import tn.esprit.sante.analyse.clients.UserClient;
import tn.esprit.sante.analyse.dto.UserDto;

/** Un patient ne lit que ses propres resultats. Le role a deja ete verifie par {@link SecurityConfig}. */
@Component
public class Acces {

    private static final String NUMERO = Acces.class.getName() + ".numero";

    private final UserClient utilisateurs;

    public Acces(UserClient utilisateurs) { this.utilisateurs = utilisateurs; }

    /** userId null = les resultats de tous les patients : administration seulement. */
    public void lireResultats(Long userId) {
        if (a("ADMIN") || (a("MEDECIN") && userId != null)) return;
        if (userId == null || !a("PATIENT") || !userId.equals(moi()))
            throw new AccessDeniedException("Ces resultats appartiennent a un autre patient");
    }

    /** Refuse un compte suspendu, quel que soit son role. */
    public void compteActif() { moi(); }

    /** Numero SANTEA de la personne connectee, demande une seule fois a user-service par requete. */
    private Long moi() {
        RequestAttributes requete = RequestContextHolder.getRequestAttributes();
        if (requete != null && requete.getAttribute(NUMERO, RequestAttributes.SCOPE_REQUEST) instanceof Long connu) return connu;
        Long numero = numeroActif();
        if (requete != null) requete.setAttribute(NUMERO, numero, RequestAttributes.SCOPE_REQUEST);
        return numero;
    }

    private Long numeroActif() {
        UserDto profil = utilisateurs.moi();
        if (profil == null || profil.id() == null || !"ACTIF".equals(profil.statut())) throw new AccessDeniedException("Compte inactif");
        return profil.id();
    }

    private static boolean a(String role) {
        Authentication connexion = SecurityContextHolder.getContext().getAuthentication();
        return connexion != null && connexion.getAuthorities().stream().anyMatch(x -> x.getAuthority().equals("ROLE_" + role));
    }
}
