package org.example.coaching.service;

import org.example.coaching.dto.SeanceRequest;
import org.example.coaching.dto.SeanceResponse;
import org.example.coaching.dto.SeanceStatutRequest;
import org.example.coaching.entity.IntensiteSeance;
import org.example.coaching.entity.ProgrammeSportif;
import org.example.coaching.entity.Seance;
import org.example.coaching.entity.StatutSeance;
import org.example.coaching.exception.RegleMetierException;
import org.example.coaching.messaging.SeanceDeplacee;
import org.example.coaching.messaging.SeancesAjoutees;
import org.example.coaching.repository.ProgrammeRepository;
import org.example.coaching.repository.SeanceRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.example.coaching.service.Donnees.LUNDI;
import static org.example.coaching.service.Donnees.le;
import static org.example.coaching.service.Donnees.programme;
import static org.example.coaching.service.Donnees.seance;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

/** Changement de statut d'une seance avec l'effort ressenti (RPE). Sans base. */
class SeanceServiceTest {

    private final SeanceRepository seances = mock(SeanceRepository.class);
    private final ProgrammeRepository programmes = mock(ProgrammeRepository.class);
    private final AjustementRpeService ajustement = mock(AjustementRpeService.class);
    private final ApplicationEventPublisher evenements = mock(ApplicationEventPublisher.class);
    private final SeanceService service = new SeanceService(seances, programmes, ajustement, evenements);
    private Seance seance;

    @BeforeEach
    void init() {
        ProgrammeSportif p = programme(LUNDI, LUNDI.plusDays(27));
        seance = seance(p, le(LUNDI), 45, IntensiteSeance.MODEREE, StatutSeance.PLANIFIEE, null);
        given(seances.findById(1L)).willReturn(Optional.of(seance));
        given(seances.save(any())).willAnswer(a -> a.getArgument(0));
    }

    // ---------- signaux pour la cloche du patient ----------

    private static final LocalDate DEMAIN = LocalDate.now().plusDays(1);

    /** Programme ouvert autour d'aujourd'hui, avec une seance prevue demain. */
    private ProgrammeSportif programmeActuel() {
        ProgrammeSportif p = programme(LocalDate.now().minusDays(10), LocalDate.now().plusDays(20));
        given(programmes.findById(66L)).willReturn(Optional.of(p));
        given(seances.findById(2L)).willReturn(Optional.of(
                seance(p, le(DEMAIN), 45, IntensiteSeance.MODEREE, StatutSeance.PLANIFIEE, null)));
        return p;
    }

    private static SeanceRequest demande(LocalDateTime date, String titre, StatutSeance statut) {
        return new SeanceRequest(titre, null, date, 45, IntensiteSeance.MODEREE, statut);
    }

    @Test
    void ajouterUneSeanceAVenirPrevientLePatient() {
        ProgrammeSportif p = programmeActuel();
        service.creer(66L, demande(le(DEMAIN), "Marche", null));
        verify(evenements).publishEvent(new SeancesAjoutees(p.getPatientId(), 1, le(DEMAIN)));
    }

    @Test
    void deplacerUneSeancePrevientLePatient() {
        ProgrammeSportif p = programmeActuel();
        service.modifier(2L, demande(le(DEMAIN).plusHours(1), "Marche", null));
        verify(evenements).publishEvent(new SeanceDeplacee(p.getPatientId(), le(DEMAIN).plusHours(1)));
    }

    @Test
    void pasDeSignalSansChangementDeDateNiPourUneSeancePasseeOuAnnulee() {
        programmeActuel();
        service.modifier(2L, demande(le(DEMAIN), "Autre titre", null));
        service.modifier(2L, demande(le(DEMAIN).plusHours(2), "Marche", StatutSeance.ANNULEE));
        service.creer(66L, demande(le(LocalDate.now().minusDays(2)), "Marche", null));
        verifyNoInteractions(evenements);
    }

    // ---------- statut ----------

    @Test
    void realiseeAvecRessentiDeclencheLAjustement() {
        SeanceResponse r = service.modifierStatut(1L, new SeanceStatutRequest(StatutSeance.REALISEE, 9));

        assertThat(r.statut()).isEqualTo(StatutSeance.REALISEE);
        assertThat(r.rpe()).isEqualTo(9);
        verify(ajustement).apresEvaluation(any(), any());
    }

    @Test
    void realiseeSansRessentiNeDeclencheRien() {
        SeanceResponse r = service.modifierStatut(1L, new SeanceStatutRequest(StatutSeance.REALISEE, null));

        assertThat(r.rpe()).isNull();
        verify(ajustement, never()).apresEvaluation(any(), any());
    }

    @Test
    void ressentiRefusePourUneSeanceNonRealisee() {
        assertThatThrownBy(() -> service.modifierStatut(1L, new SeanceStatutRequest(StatutSeance.ANNULEE, 7)))
                .isInstanceOf(RegleMetierException.class)
                .hasMessageContaining("REALISEE");
        verify(seances, never()).save(any());
    }

    @Test
    void repasserEnPlanifieeEffaceLeRessenti() {
        seance.setStatut(StatutSeance.REALISEE);
        seance.setRpe(8);

        SeanceResponse r = service.modifierStatut(1L, new SeanceStatutRequest(StatutSeance.PLANIFIEE, null));

        assertThat(r.rpe()).isNull();
        assertThat(r.statut()).isEqualTo(StatutSeance.PLANIFIEE);
    }
}
