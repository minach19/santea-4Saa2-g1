package tn.esprit.sante.user.config;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import tn.esprit.sante.user.entities.StatutCompte;
import tn.esprit.sante.user.entities.User;
import tn.esprit.sante.user.repositories.UserRepository;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class CompteActifTest {

    private final UserRepository utilisateurs = mock(UserRepository.class);
    private final CompteActif compteActif = new CompteActif(utilisateurs);

    private void connecter(StatutCompte statut) {
        User u = new User();
        u.setStatut(statut);
        when(utilisateurs.findByEmail("a@b.tn")).thenReturn(Optional.of(u));
        Jwt jwt = Jwt.withTokenValue("jeton").header("alg", "none").claim("email", "A@b.tn").build();
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt, List.of()));
    }

    @AfterEach
    void deconnecter() { SecurityContextHolder.clearContext(); }

    @Test
    void unCompteSuspenduEstRefuse() {
        connecter(StatutCompte.SUSPENDU);
        assertThrows(AccessDeniedException.class, () -> compteActif.preHandle(null, null, null));
        connecter(StatutCompte.ACTIF);
        assertTrue(compteActif.preHandle(null, null, null));
    }

    @Test
    void lesAppelsSansConnexionDesAutresServicesPassent() {
        assertTrue(compteActif.preHandle(null, null, null));
        verifyNoInteractions(utilisateurs);
    }
}
