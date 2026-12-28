package com.santea.servicesantequotidienne.securite;

import com.santea.servicesantequotidienne.entity.JourneeSante;
import com.santea.servicesantequotidienne.repository.*;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AccesTest {

    private final UtilisateurClient utilisateurs = mock(UtilisateurClient.class);
    private final JourneeSanteRepository journees = mock(JourneeSanteRepository.class);
    private final SymptomeQuotidienRepository symptomes = mock(SymptomeQuotidienRepository.class);
    private final Acces acces = new Acces(utilisateurs, journees, symptomes);

    @BeforeEach
    void donnees() {
        when(journees.findById(5L)).thenReturn(Optional.of(JourneeSante.builder().id(5L).userId(13L).build()));
        when(symptomes.proprietaire(7L)).thenReturn(Optional.of(13L));
    }

    private void connecter(String role, long numero) {
        Jwt jwt = Jwt.withTokenValue("jeton").header("alg", "none").subject("x").build();
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt, List.of(new SimpleGrantedAuthority("ROLE_" + role))));
        when(utilisateurs.numero("jeton")).thenReturn(numero);
    }

    private void refuse(org.junit.jupiter.api.function.Executable action) { assertThrows(AccessDeniedException.class, action); }

    @AfterEach
    void deconnecter() { SecurityContextHolder.clearContext(); }

    @Test
    void lePatientAtteintSeulementSesDonnees() {
        connecter("PATIENT", 13);
        assertDoesNotThrow(() -> { acces.lire(13L); acces.saJournee(5L); acces.sonSymptome(7L); });
        connecter("PATIENT", 11);
        refuse(() -> acces.lire(13L));
        refuse(() -> acces.saJournee(5L));
        refuse(() -> acces.sonSymptome(7L));
    }

    @Test
    void uneDonneeInconnueEstRefusee() {
        connecter("PATIENT", 13);
        refuse(() -> acces.saJournee(99L));
        refuse(() -> acces.saJournee(null));
        refuse(() -> acces.soi(null));
    }

    @Test
    void lesSoignantsLisentSansModifier() {
        when(utilisateurs.patientsDuMedecin("jeton")).thenReturn(Set.of(13L));
        for (String role : List.of("MEDECIN", "NUTRITIONNISTE")) {
            connecter(role, 2);
            assertDoesNotThrow(() -> acces.lire(13L));
            refuse(() -> acces.saJournee(5L));
        }
    }

    @Test
    void leMedecinNeLitQueSesPatientsEtLAdministrationPersonne() {
        when(utilisateurs.patientsDuMedecin("jeton")).thenReturn(Set.of(11L));
        connecter("MEDECIN", 2);
        assertDoesNotThrow(() -> acces.lire(11L));
        refuse(() -> acces.lire(13L));
        connecter("ADMIN", 1);
        refuse(() -> acces.lire(13L));
    }

    @Test
    void sansConnexionToutEstRefuse() { refuse(() -> acces.lire(13L)); }
}
