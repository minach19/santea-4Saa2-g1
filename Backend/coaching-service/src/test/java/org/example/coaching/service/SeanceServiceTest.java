package org.example.coaching.service;

import org.example.coaching.dto.SeanceResponse;
import org.example.coaching.dto.SeanceStatutRequest;
import org.example.coaching.entity.IntensiteSeance;
import org.example.coaching.entity.ProgrammeSportif;
import org.example.coaching.entity.Seance;
import org.example.coaching.entity.StatutSeance;
import org.example.coaching.exception.RegleMetierException;
import org.example.coaching.repository.ProgrammeRepository;
import org.example.coaching.repository.SeanceRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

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

/** Changement de statut d'une seance avec l'effort ressenti (RPE). Sans base. */
class SeanceServiceTest {

    private final SeanceRepository seances = mock(SeanceRepository.class);
    private final ProgrammeRepository programmes = mock(ProgrammeRepository.class);
    private final AjustementRpeService ajustement = mock(AjustementRpeService.class);
    private final SeanceService service = new SeanceService(seances, programmes, ajustement);
    private Seance seance;

    @BeforeEach
    void init() {
        ProgrammeSportif p = programme(LUNDI, LUNDI.plusDays(27));
        seance = seance(p, le(LUNDI), 45, IntensiteSeance.MODEREE, StatutSeance.PLANIFIEE, null);
        given(seances.findById(1L)).willReturn(Optional.of(seance));
        given(seances.save(any())).willAnswer(a -> a.getArgument(0));
    }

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
