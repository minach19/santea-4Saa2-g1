package org.example.coaching.service;

import org.example.coaching.entity.AdaptationRegime;
import org.example.coaching.entity.AjustementIntensite;
import org.example.coaching.entity.ProgrammeSportif;
import org.example.coaching.entity.Seance;
import org.example.coaching.entity.SensAjustement;
import org.example.coaching.repository.AdaptationRegimeRepository;
import org.example.coaching.repository.AjustementIntensiteRepository;
import org.example.coaching.repository.SeanceRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.example.coaching.entity.IntensiteSeance.ELEVEE;
import static org.example.coaching.entity.IntensiteSeance.FAIBLE;
import static org.example.coaching.entity.IntensiteSeance.MODEREE;
import static org.example.coaching.entity.StatutSeance.ANNULEE;
import static org.example.coaching.entity.StatutSeance.PLANIFIEE;
import static org.example.coaching.entity.StatutSeance.REALISEE;
import static org.example.coaching.service.Donnees.LUNDI;
import static org.example.coaching.service.Donnees.le;
import static org.example.coaching.service.Donnees.programme;
import static org.example.coaching.service.Donnees.seance;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

/** Ajustement automatique de l'intensite selon l'effort ressenti (RPE). Sans base. */
class AjustementRpeServiceTest {

    private final SeanceRepository seances = mock(SeanceRepository.class);
    private final AjustementIntensiteRepository ajustements = mock(AjustementIntensiteRepository.class);
    private final AdaptationRegimeRepository adaptations = mock(AdaptationRegimeRepository.class);
    private final AjustementRpeService service = new AjustementRpeService(seances, ajustements, adaptations);

    private final LocalDateTime maintenant = le(LUNDI.plusDays(4)).plusHours(2);
    private ProgrammeSportif p;

    @BeforeEach
    void init() {
        p = programme(LUNDI, LUNDI.plusDays(27));
        given(ajustements.findFirstByProgrammeIdOrderByIdDesc(66L)).willReturn(Optional.empty());
        given(ajustements.save(any())).willAnswer(a -> a.getArgument(0));
        given(adaptations.findByProgrammeId(66L)).willReturn(Optional.empty());
    }

    @Test
    void effortEleveDeuxFoisDeSuiteBaisseLesSeancesAVenir() {
        seance(p, le(LUNDI), 45, MODEREE, REALISEE, 8);
        Seance derniere = seance(p, le(LUNDI.plusDays(2)), 45, MODEREE, REALISEE, 9);
        Seance manquee = seance(p, le(LUNDI.plusDays(3)), 60, ELEVEE, PLANIFIEE, null);
        Seance aVenir1 = seance(p, le(LUNDI.plusDays(7)), 60, ELEVEE, PLANIFIEE, null);
        Seance aVenir2 = seance(p, le(LUNDI.plusDays(9)), 45, MODEREE, PLANIFIEE, null);
        Seance dejaFaible = seance(p, le(LUNDI.plusDays(11)), 30, FAIBLE, PLANIFIEE, null);
        Seance annulee = seance(p, le(LUNDI.plusDays(12)), 60, ELEVEE, ANNULEE, null);

        Optional<AjustementIntensite> a = service.apresEvaluation(derniere, maintenant);

        assertThat(a).isPresent();
        assertThat(a.get().getSens()).isEqualTo(SensAjustement.BAISSE);
        assertThat(a.get().getSeancesModifiees()).isEqualTo(2);
        assertThat(a.get().getRpePrecedent()).isEqualTo(8);
        assertThat(a.get().getRpeDernier()).isEqualTo(9);
        assertThat(a.get().getDateDerniereSeanceEvaluee()).isEqualTo(derniere.getDatePrevue());
        assertThat(a.get().getMotif()).contains("réduite", "RPE 8 puis 9", "2 séances à venir");
        assertThat(aVenir1.getIntensite()).isEqualTo(MODEREE);
        assertThat(aVenir2.getIntensite()).isEqualTo(FAIBLE);
        assertThat(dejaFaible.getIntensite()).isEqualTo(FAIBLE);
        assertThat(manquee.getIntensite()).isEqualTo(ELEVEE);
        assertThat(annulee.getIntensite()).isEqualTo(ELEVEE);
        verify(seances).saveAll(anyList());
    }

    @Test
    void effortFaibleDeuxFoisAugmenteSansDepasserLAdaptationAuRegime() {
        AdaptationRegime adaptation = new AdaptationRegime();
        adaptation.setIntensiteConseillee(MODEREE);
        given(adaptations.findByProgrammeId(66L)).willReturn(Optional.of(adaptation));
        seance(p, le(LUNDI), 30, FAIBLE, REALISEE, 3);
        Seance derniere = seance(p, le(LUNDI.plusDays(2)), 30, FAIBLE, REALISEE, 4);
        Seance faible = seance(p, le(LUNDI.plusDays(7)), 30, FAIBLE, PLANIFIEE, null);
        Seance moderee = seance(p, le(LUNDI.plusDays(9)), 45, MODEREE, PLANIFIEE, null);

        Optional<AjustementIntensite> a = service.apresEvaluation(derniere, maintenant);

        assertThat(a).isPresent();
        assertThat(a.get().getSens()).isEqualTo(SensAjustement.HAUSSE);
        assertThat(a.get().getSeancesModifiees()).isEqualTo(1);
        assertThat(a.get().getMotif()).contains("augmentée", "modérée");
        assertThat(faible.getIntensite()).isEqualTo(MODEREE);
        assertThat(moderee.getIntensite()).isEqualTo(MODEREE);
    }

    @Test
    void ressentiMoyenOuUneSeuleSeanceNotee() {
        Seance seule = seance(p, le(LUNDI), 45, MODEREE, REALISEE, 9);
        seance(p, le(LUNDI.plusDays(7)), 60, ELEVEE, PLANIFIEE, null);
        assertThat(service.apresEvaluation(seule, maintenant)).isEmpty();

        Seance moyenne = seance(p, le(LUNDI.plusDays(2)), 45, MODEREE, REALISEE, 6);
        assertThat(service.apresEvaluation(moyenne, maintenant)).isEmpty();
        verify(ajustements, never()).save(any());
    }

    @Test
    void apresUnAjustementSeulesLesSeancesSuivantesComptent() {
        seance(p, le(LUNDI), 45, MODEREE, REALISEE, 9);
        seance(p, le(LUNDI.plusDays(1)), 45, MODEREE, REALISEE, 9);
        Seance nouvelle = seance(p, le(LUNDI.plusDays(3)), 45, MODEREE, REALISEE, 9);
        seance(p, le(LUNDI.plusDays(7)), 60, ELEVEE, PLANIFIEE, null);
        AjustementIntensite precedent = new AjustementIntensite();
        precedent.setDateDerniereSeanceEvaluee(le(LUNDI.plusDays(1)));
        given(ajustements.findFirstByProgrammeIdOrderByIdDesc(66L)).willReturn(Optional.of(precedent));

        assertThat(service.apresEvaluation(nouvelle, maintenant)).isEmpty();
    }

    @Test
    void rienAAjusterSiAucuneSeanceAVenirNeChange() {
        seance(p, le(LUNDI), 30, FAIBLE, REALISEE, 9);
        Seance derniere = seance(p, le(LUNDI.plusDays(2)), 30, FAIBLE, REALISEE, 10);
        seance(p, le(LUNDI.plusDays(7)), 30, FAIBLE, PLANIFIEE, null);

        assertThat(service.apresEvaluation(derniere, maintenant)).isEmpty();
        verify(ajustements, never()).save(any());
    }
}
