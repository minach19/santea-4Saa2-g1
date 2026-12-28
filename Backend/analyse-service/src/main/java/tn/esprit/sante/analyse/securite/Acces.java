package tn.esprit.sante.analyse.securite;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import tn.esprit.sante.analyse.clients.PatientsClient;
import tn.esprit.sante.analyse.clients.UserClient;
import tn.esprit.sante.analyse.dto.ResultatAnalyseResponse;
import tn.esprit.sante.analyse.dto.UserDto;

import java.util.List;
import java.util.Set;

/** Un patient ne lit que ses propres resultats, un medecin que ceux de ses patients. Le role a deja ete verifie par {@link SecurityConfig}. */
@Component
public class Acces {

    private static final String NUMERO = Acces.class.getName() + ".numero";

    private final UserClient utilisateurs;

    private final PatientsClient patients;

    public Acces(UserClient utilisateurs, PatientsClient patients) {
        this.utilisateurs = utilisateurs;
        this.patients = patients;
    }

    /** userId null = tous les patients : seulement pour un medecin, dont la liste est ensuite reduite par {@link #visibles}. */
    public void lireResultats(Long userId) {
        if (a("MEDECIN")) {
            if (userId != null) gererPatient(userId);
            return;
        }
        if (userId == null || !a("PATIENT") || !userId.equals(moi()))
            throw new AccessDeniedException("Ces resultats appartiennent a un autre patient");
    }

    /** Resultats a montrer : un medecin ne voit que ses patients. */
    public List<ResultatAnalyseResponse> visibles(List<ResultatAnalyseResponse> resultats) {
        if (!a("MEDECIN")) return resultats;
        Set<Long> siens = mesPatients();
        return resultats.stream().filter(r -> siens.contains(r.userId())).toList();
    }

    /** Ajouter, modifier ou supprimer un resultat : le medecin du patient. */
    public void gererPatient(Long userId) {
        if (!a("MEDECIN") || userId == null || !mesPatients().contains(userId))
            throw new AccessDeniedException("Ce patient n'est pas suivi par ce medecin");
    }

    private Set<Long> mesPatients() {
        if (SecurityContextHolder.getContext().getAuthentication() instanceof JwtAuthenticationToken jeton)
            return patients.duMedecin(jeton.getToken().getTokenValue());
        throw new AccessDeniedException("Connexion requise");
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
