package tn.esprit.sante.user.config;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import tn.esprit.sante.user.entities.Role;
import tn.esprit.sante.user.entities.StatutCompte;
import tn.esprit.sante.user.entities.User;

import java.util.List;
import java.util.Set;

/**
 * Qui peut lire les utilisateurs. Les professionnels et l'administration lisent tout. Un patient lit sa propre fiche et
 * l'annuaire des professionnels (pour prendre rendez-vous), sans leurs coordonnees ; jamais un autre patient.
 */
@Component
public class Acces {

    private static final Set<Role> PROFESSIONNELS = Set.of(Role.MEDECIN, Role.NUTRITIONNISTE, Role.COACH, Role.PHARMACIEN);

    public void reserveAuPersonnel() {
        if (!personnel()) throw new AccessDeniedException("Reserve aux professionnels et a l'administration");
    }

    /** Controle a faire avant de lire la liste : sans role precis, elle contient aussi les patients. */
    public void lireListe(Role role) {
        if (role == null || !PROFESSIONNELS.contains(role)) reserveAuPersonnel();
    }

    public List<User> liste(List<User> utilisateurs) {
        if (personnel()) return utilisateurs;
        return utilisateurs.stream().filter(u -> PROFESSIONNELS.contains(u.getRole()) && u.getStatut() == StatutCompte.ACTIF)
                .map(Acces::sansCoordonnees).toList();
    }

    public User fiche(User cible) {
        if (personnel() || moi(cible)) return cible;
        if (!PROFESSIONNELS.contains(cible.getRole())) reserveAuPersonnel();
        return sansCoordonnees(cible);
    }

    /** Coordonnees d'une personne (telephone, pays) : elle-meme ou le personnel. */
    public void coordonnees(User cible) {
        if (!moi(cible)) reserveAuPersonnel();
    }

    private static boolean personnel() {
        Authentication connexion = SecurityContextHolder.getContext().getAuthentication();
        return connexion != null && connexion.getAuthorities().stream().map(a -> a.getAuthority())
                .anyMatch(a -> a.equals("ROLE_ADMIN") || PROFESSIONNELS.stream().anyMatch(r -> a.equals("ROLE_" + r)));
    }

    private static boolean moi(User cible) {
        return SecurityContextHolder.getContext().getAuthentication() instanceof JwtAuthenticationToken connexion
                && cible.getEmail() != null && cible.getEmail().equalsIgnoreCase(connexion.getToken().getClaimAsString("email"));
    }

    private static User sansCoordonnees(User u) {
        User copie = new User();
        copie.setId(u.getId());
        copie.setNom(u.getNom());
        copie.setPrenom(u.getPrenom());
        copie.setRole(u.getRole());
        copie.setSpecialite(u.getSpecialite());
        copie.setStatut(u.getStatut());
        return copie;
    }
}
