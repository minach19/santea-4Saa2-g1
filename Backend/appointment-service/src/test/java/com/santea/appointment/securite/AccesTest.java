package com.santea.appointment.securite;

import com.santea.appointment.client.SuiviClient;
import com.santea.appointment.client.UserClient;
import com.santea.appointment.dto.PatientSuivi;
import com.santea.appointment.dto.ProfilConnecte;
import com.santea.appointment.dto.RendezVousRequest;
import com.santea.appointment.enums.StatusRendezVous;
import com.santea.appointment.exception.*;
import com.santea.appointment.model.Consultation;
import com.santea.appointment.model.RendezVous;
import com.santea.appointment.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.AfterEach;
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

    private final UserClient utilisateurs = mock(UserClient.class);
    private final SuiviClient suivi = mock(SuiviClient.class);
    private final RendezVousRepository rendezVous = mock(RendezVousRepository.class);
    private final ConsultationRepository consultations = mock(ConsultationRepository.class);
    private final Acces acces = new Acces(utilisateurs, suivi, rendezVous, consultations);
    private final RendezVous rdv = rdv("r1", "13", StatusRendezVous.CONFIRMED);

    private static RendezVous rdv(String id, String patient, StatusRendezVous statut) {
        RendezVous r = new RendezVous();
        r.setId(id);
        r.setPatientId(patient);
        r.setDoctorId("20");
        r.setDateRendezVous("2027-01-05");
        r.setHeureDebut("10:00");
        r.setMotif("secret medical");
        r.setStatus(statut);
        return r;
    }

    private static RendezVousRequest demande(String patient, String professionnel) {
        RendezVousRequest d = new RendezVousRequest();
        d.setPatientId(patient);
        d.setDoctorId(professionnel);
        return d;
    }

    @BeforeEach
    void donnees() {
        Consultation c = new Consultation();
        c.setRendezVousId("r1");
        when(rendezVous.findById("r1")).thenReturn(Optional.of(rdv));
        when(rendezVous.findByDoctorId("20")).thenReturn(List.of(rdv, rdv("r9", "11", StatusRendezVous.CANCELLED)));
        when(consultations.findById("c1")).thenReturn(Optional.of(c));
    }

    private void connecter(String role, long id) {
        Jwt jwt = Jwt.withTokenValue("jeton").header("alg", "none").subject("x").build();
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt, List.of(new SimpleGrantedAuthority("ROLE_" + role))));
        when(utilisateurs.moi("Bearer jeton")).thenReturn(new ProfilConnecte(id, "ACTIF"));
    }

    private void refuse(org.junit.jupiter.api.function.Executable action) { assertThrows(AccessDeniedException.class, action); }
    private void introuvable(org.junit.jupiter.api.function.Executable action) { assertThrows(RendezVousNotFoundException.class, action); }

    @AfterEach
    void deconnecter() { SecurityContextHolder.clearContext(); }

    @Test
    void lePatientAtteintSeulementSesRendezVous() {
        connecter("PATIENT", 13);
        assertDoesNotThrow(() -> { acces.lire("r1"); acces.gerer("r1"); acces.lirePatient("13"); acces.lireConsultation("c1"); acces.ecrirePour(demande("13", "20")); });
        connecter("PATIENT", 11);
        introuvable(() -> acces.lire("r1"));
        introuvable(() -> acces.gerer("r1"));
        refuse(() -> acces.lirePatient("13"));
        refuse(() -> acces.ecrirePour(demande("13", "20")));
        assertThrows(ConsultationNotFoundException.class, () -> acces.lireConsultation("c1"));
    }

    /** Patients et professionnels ont des numeros de la meme suite : le role compte autant que le numero. */
    @Test
    void unNumeroSeulNeSuffitPas() {
        connecter("PATIENT", 20);
        introuvable(() -> acces.gerer("r1"));
        connecter("MEDECIN", 13);
        introuvable(() -> acces.gerer("r1"));
    }

    @Test
    void leProfessionnelGereSeulementLesSiens() {
        connecter("MEDECIN", 20);
        assertDoesNotThrow(() -> { acces.gerer("r1"); acces.gererConsultation("c1"); acces.ecrirePour(demande("13", "20")); });
        connecter("MEDECIN", 21);
        introuvable(() -> acces.gerer("r1"));
        refuse(() -> acces.ecrirePour(demande("13", "20")));
        assertThrows(ConsultationNotFoundException.class, () -> acces.gererConsultation("c1"));
    }

    @Test
    void leMedecinNAtteintQueSesPatients() {
        connecter("MEDECIN", 20);
        assertEquals(Set.of("13"), acces.mesPatients());
        assertDoesNotThrow(() -> { acces.lire("r1"); acces.lirePatient("13"); acces.lireConsultation("c1"); });
        refuse(() -> acces.lirePatient("11")); // rendez-vous annule
        refuse(() -> acces.ecrirePour(demande("11", "20")));
        connecter("MEDECIN", 21);
        introuvable(() -> acces.lire("r1"));
        refuse(() -> acces.lirePatient("13"));
        assertThrows(ConsultationNotFoundException.class, () -> acces.lireConsultation("c1"));
        // Associe par l'administration : le dossier s'ouvre, mais le rendez-vous reste gere par son medecin
        when(suivi.mesPatients("Bearer jeton")).thenReturn(List.of(new PatientSuivi(13L)));
        assertDoesNotThrow(() -> { acces.lire("r1"); acces.lirePatient("13"); acces.lireConsultation("c1"); acces.ecrirePour(demande("13", "21")); });
        introuvable(() -> acces.gerer("r1"));
    }

    @Test
    void sansLeServiceDesAssociationsLAgendaSuffit() {
        connecter("MEDECIN", 20);
        when(suivi.mesPatients("Bearer jeton")).thenThrow(mock(feign.FeignException.ServiceUnavailable.class));
        assertEquals(Set.of("13"), acces.mesPatients());
    }

    @Test
    void lAgendaCacheLesAutresPatients() {
        List<RendezVous> agenda = List.of(rdv, rdv("r2", "11", StatusRendezVous.PENDING), rdv("r3", "11", StatusRendezVous.CANCELLED));
        connecter("PATIENT", 13);
        List<RendezVous> vu = acces.agenda("20", agenda);
        assertEquals(2, vu.size());
        assertSame(rdv, vu.get(0));
        RendezVous occupe = vu.get(1);
        assertEquals("10:00", occupe.getHeureDebut());
        assertNull(occupe.getId());
        assertNull(occupe.getPatientId());
        assertNull(occupe.getMotif());
        connecter("MEDECIN", 20);
        assertEquals(agenda, acces.agenda("20", agenda));
        connecter("MEDECIN", 21);
        assertTrue(acces.agenda("20", agenda).stream().allMatch(r -> r.getPatientId() == null));
    }

    @Test
    void unCompteSuspenduEstRefuseQuelQueSoitSonRole() {
        for (String role : List.of("PATIENT", "MEDECIN", "NUTRITIONNISTE", "ADMIN")) {
            connecter(role, 20);
            assertDoesNotThrow(acces::compteActif);
            when(utilisateurs.moi("Bearer jeton")).thenReturn(new ProfilConnecte(20L, "SUSPENDU"));
            refuse(acces::compteActif);
        }
    }

    @Test
    void lAdministrationNAccedePasAuxRendezVous() {
        connecter("ADMIN", 1);
        introuvable(() -> acces.lire("r1"));
        introuvable(() -> acces.gerer("r1"));
        refuse(() -> acces.lirePatient("13"));
        refuse(() -> acces.ecrirePour(demande("13", "20")));
        assertThrows(ConsultationNotFoundException.class, () -> acces.lireConsultation("c1"));
        assertTrue(acces.agenda("20", List.of(rdv)).stream().allMatch(r -> r.getPatientId() == null));
    }

    @Test
    void unInconnuNAccedeARien() {
        connecter("PATIENT", 13);
        introuvable(() -> acces.lire("absent"));
        when(utilisateurs.moi("Bearer jeton")).thenReturn(new ProfilConnecte(13L, "SUSPENDU"));
        refuse(() -> acces.lire("r1"));
        SecurityContextHolder.clearContext();
        refuse(() -> acces.lirePatient("13"));
    }
}
