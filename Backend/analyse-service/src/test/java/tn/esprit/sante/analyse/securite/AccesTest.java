package tn.esprit.sante.analyse.securite;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import tn.esprit.sante.analyse.clients.PatientsClient;
import tn.esprit.sante.analyse.clients.UserClient;
import tn.esprit.sante.analyse.dto.ResultatAnalyseResponse;
import tn.esprit.sante.analyse.dto.UserDto;

import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AccesTest {

    private final UserClient utilisateurs = mock(UserClient.class);
    private final PatientsClient patients = mock(PatientsClient.class);
    private final Acces acces = new Acces(utilisateurs, patients);

    private void connecter(String role, long id, String statut) {
        Jwt jwt = Jwt.withTokenValue("jeton").header("alg", "none").subject("x").build();
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt, List.of(new SimpleGrantedAuthority("ROLE_" + role))));
        when(utilisateurs.moi()).thenReturn(new UserDto(id, "n", "p", "e", role, statut));
    }

    private void refuse(Long patient) { assertThrows(AccessDeniedException.class, () -> acces.lireResultats(patient)); }

    @AfterEach
    void deconnecter() { SecurityContextHolder.clearContext(); }

    @Test
    void lePatientLitSeulementSesResultats() {
        connecter("PATIENT", 13, "ACTIF");
        assertDoesNotThrow(() -> acces.lireResultats(13L));
        refuse(11L);
        refuse(null);
        connecter("PATIENT", 13, "SUSPENDU");
        refuse(13L);
    }

    @Test
    void leMedecinNAtteintQueSesPatients() {
        connecter("MEDECIN", 2, "ACTIF");
        when(patients.duMedecin("jeton")).thenReturn(Set.of(13L));
        assertDoesNotThrow(() -> { acces.lireResultats(13L); acces.lireResultats(null); acces.gererPatient(13L); });
        refuse(11L);
        assertThrows(AccessDeniedException.class, () -> acces.gererPatient(11L));
        assertThrows(AccessDeniedException.class, () -> acces.gererPatient(null));
        ResultatAnalyseResponse sien = mock(ResultatAnalyseResponse.class), autre = mock(ResultatAnalyseResponse.class);
        when(sien.userId()).thenReturn(13L);
        when(autre.userId()).thenReturn(11L);
        assertEquals(List.of(sien), acces.visibles(List.of(sien, autre)));
    }

    @Test
    void lAdministrationNeLitNiNEcritLesResultats() {
        connecter("ADMIN", 1, "ACTIF");
        refuse(13L);
        refuse(null);
        assertThrows(AccessDeniedException.class, () -> acces.gererPatient(13L));
    }

    @Test
    void unCompteSuspenduEstRefuseQuelQueSoitSonRole() {
        for (String role : List.of("PATIENT", "MEDECIN", "ADMIN")) {
            connecter(role, 2, "SUSPENDU");
            assertThrows(AccessDeniedException.class, acces::compteActif);
            connecter(role, 2, "ACTIF");
            assertDoesNotThrow(acces::compteActif);
        }
    }

    @Test
    void sansConnexionToutEstRefuse() { refuse(13L); }
}
