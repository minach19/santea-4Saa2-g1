package tn.esprit.sante.user.config;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import tn.esprit.sante.user.entities.Role;
import tn.esprit.sante.user.entities.StatutCompte;
import tn.esprit.sante.user.entities.User;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class AccesTest {

    private final Acces acces = new Acces();
    private final User moi = user(1L, Role.PATIENT, "moi@b.tn", StatutCompte.ACTIF);
    private final User autre = user(2L, Role.PATIENT, "autre@b.tn", StatutCompte.ACTIF);
    private final User medecin = user(3L, Role.MEDECIN, "dr@b.tn", StatutCompte.ACTIF);

    private static User user(Long id, Role role, String email, StatutCompte statut) {
        User u = new User();
        u.setId(id);
        u.setNom("Nom" + id);
        u.setRole(role);
        u.setEmail(email);
        u.setTelephone("+21620000000");
        u.setStatut(statut);
        return u;
    }

    private static void connecter(Role role, String email) {
        Jwt jwt = Jwt.withTokenValue("jeton").header("alg", "none").claim("email", email).build();
        SecurityContextHolder.getContext().setAuthentication(
                new JwtAuthenticationToken(jwt, List.of(new SimpleGrantedAuthority("ROLE_" + role))));
    }

    @AfterEach
    void deconnecter() { SecurityContextHolder.clearContext(); }

    @Test
    void unPatientLitSaFicheMaisPasCelleDUnAutrePatient() {
        connecter(Role.PATIENT, "Moi@b.tn");
        assertSame(moi, acces.fiche(moi));
        assertDoesNotThrow(() -> acces.coordonnees(moi));
        assertThrows(AccessDeniedException.class, () -> acces.fiche(autre));
        assertThrows(AccessDeniedException.class, () -> acces.coordonnees(medecin));
        assertThrows(AccessDeniedException.class, acces::reserveAuPersonnel);
    }

    @Test
    void unPatientLitLAnnuaireDesProfessionnelsSansCoordonnees() {
        connecter(Role.PATIENT, "moi@b.tn");
        for (Role role : new Role[]{null, Role.PATIENT, Role.ADMIN})
            assertThrows(AccessDeniedException.class, () -> acces.lireListe(role));
        assertDoesNotThrow(() -> acces.lireListe(Role.MEDECIN));
        User suspendu = user(4L, Role.MEDECIN, "x@b.tn", StatutCompte.SUSPENDU);
        List<User> liste = acces.liste(List.of(medecin, suspendu, autre));
        assertEquals(1, liste.size());
        assertEquals("Nom3", liste.get(0).getNom());
        assertNull(liste.get(0).getEmail());
        assertNull(acces.fiche(medecin).getTelephone());
        assertEquals("dr@b.tn", medecin.getEmail());
    }

    @Test
    void lePersonnelLitTout() {
        for (Role role : new Role[]{Role.MEDECIN, Role.NUTRITIONNISTE, Role.COACH, Role.PHARMACIEN, Role.ADMIN}) {
            connecter(role, "pro@b.tn");
            assertDoesNotThrow(() -> acces.lireListe(null));
            assertSame(autre, acces.fiche(autre));
            assertEquals(2, acces.liste(List.of(medecin, autre)).size());
        }
    }

    @Test
    void sansConnexionRienNEstLisible() {
        assertThrows(AccessDeniedException.class, () -> acces.lireListe(null));
        assertThrows(AccessDeniedException.class, () -> acces.fiche(autre));
    }
}
