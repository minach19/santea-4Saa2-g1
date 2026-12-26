package org.example.coaching.service;

import org.example.coaching.dto.GenerationSeancesResponse;
import org.example.coaching.dto.SeanceResponse;
import org.example.coaching.entity.AdaptationRegime;
import org.example.coaching.entity.AjustementIntensite;
import org.example.coaching.entity.CategorieRegime;
import org.example.coaching.entity.IntensiteSeance;
import org.example.coaching.entity.NiveauProgramme;
import org.example.coaching.entity.ProgrammeSportif;
import org.example.coaching.entity.SensAjustement;
import org.example.coaching.entity.StatutProgramme;
import org.example.coaching.exception.ProgrammeNotFoundException;
import org.example.coaching.exception.RegleMetierException;
import org.example.coaching.messaging.SeancesAjoutees;
import org.example.coaching.repository.AdaptationRegimeRepository;
import org.example.coaching.repository.AjustementIntensiteRepository;
import org.example.coaching.repository.ProgrammeRepository;
import org.example.coaching.repository.SeanceRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.example.coaching.entity.StatutSeance.ANNULEE;
import static org.example.coaching.entity.StatutSeance.PLANIFIEE;
import static org.example.coaching.service.Donnees.le;
import static org.example.coaching.service.Donnees.programme;
import static org.example.coaching.service.Donnees.seance;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

/** Generation du planning, statistiques, charge et ajustements d'un programme. Sans base. */
class SuiviProgrammeServiceTest {

    private final ProgrammeRepository programmes = mock(ProgrammeRepository.class);
    private final SeanceRepository seances = mock(SeanceRepository.class);
    private final AdaptationRegimeRepository adaptations = mock(AdaptationRegimeRepository.class);
    private final AjustementIntensiteRepository ajustements = mock(AjustementIntensiteRepository.class);
    private final ApplicationEventPublisher evenements = mock(ApplicationEventPublisher.class);
    private final SuiviProgrammeService service =
            new SuiviProgrammeService(programmes, seances, adaptations, ajustements, evenements);

    /** Lundi bien dans le futur : le planning commence a la date de debut du programme. */
    private static final LocalDate DEBUT = LocalDate.now().plusYears(1)
            .with(java.time.temporal.TemporalAdjusters.next(java.time.DayOfWeek.MONDAY));
    private ProgrammeSportif p;

    @BeforeEach
    void init() {
        p = programme(DEBUT, DEBUT.plusDays(13));
        given(programmes.findById(66L)).willReturn(Optional.of(p));
        given(adaptations.findByProgrammeId(66L)).willReturn(Optional.empty());
        given(seances.saveAll(anyList())).willAnswer(a -> a.getArgument(0));
    }

    @Test
    void genereLePlanningDepuisLAdaptationAuRegime() {
        AdaptationRegime a = new AdaptationRegime();
        a.setSeancesParSemaine(3);
        a.setIntensiteConseillee(IntensiteSeance.MODEREE);
        a.setCategorie(CategorieRegime.PERTE_DE_POIDS);
        a.setPlanNutritionnelId(154L);
        given(adaptations.findByProgrammeId(66L)).willReturn(Optional.of(a));
        seance(p, le(DEBUT.plusDays(2)), 50, IntensiteSeance.FAIBLE, PLANIFIEE, null);  // mercredi deja pris
        seance(p, le(DEBUT.plusDays(4)), 50, IntensiteSeance.FAIBLE, ANNULEE, null);    // vendredi annule : libre

        GenerationSeancesResponse r = service.genererSeances(66L);

        assertThat(r.seancesCreees()).isEqualTo(5);
        assertThat(r.joursDejaOccupes()).isEqualTo(1);
        assertThat(r.seancesParSemaine()).isEqualTo(3);
        assertThat(r.intensite()).isEqualTo(IntensiteSeance.MODEREE);
        assertThat(r.source()).contains("plan nutritionnel n° 154");
        assertThat(r.seances()).extracting(SeanceResponse::titre).containsOnly("Cardio et endurance");
        assertThat(r.seances()).extracting(SeanceResponse::programmeId).containsOnly(66L);
        assertThat(p.getSeances()).hasSize(7);
    }

    @Test
    void sansPlanNutritionnelLeRythmeSuitLeNiveau() {
        p.setNiveau(NiveauProgramme.INTERMEDIAIRE);

        GenerationSeancesResponse r = service.genererSeances(66L);

        assertThat(r.seancesCreees()).isEqualTo(8);
        assertThat(r.intensite()).isEqualTo(IntensiteSeance.MODEREE);
        assertThat(r.source()).contains("intermédiaire");
        // Un seul signal pour les 8 seances, avec la date de la premiere
        LocalDateTime premiere = r.seances().stream().map(SeanceResponse::datePrevue).sorted().findFirst().orElseThrow();
        verify(evenements).publishEvent(new SeancesAjoutees(p.getPatientId(), 8, premiere));
    }

    @Test
    void refuseUnProgrammeTermineOuAnnule() {
        p.setStatut(StatutProgramme.TERMINE);
        assertThatThrownBy(() -> service.genererSeances(66L)).isInstanceOf(RegleMetierException.class);
        p.setStatut(StatutProgramme.ANNULE);
        assertThatThrownBy(() -> service.genererSeances(66L)).isInstanceOf(RegleMetierException.class);
        verify(seances, never()).saveAll(anyList());
    }

    @Test
    void refuseUnePeriodeDejaPassee() {
        p.setDateDebut(LocalDate.of(2020, 1, 6));
        p.setDateFin(LocalDate.of(2020, 1, 19));
        assertThatThrownBy(() -> service.genererSeances(66L))
                .isInstanceOf(RegleMetierException.class)
                .hasMessageContaining("terminee");
    }

    @Test
    void programmeInconnu404() {
        given(programmes.findById(9L)).willReturn(Optional.empty());
        assertThatThrownBy(() -> service.statistiques(9L)).isInstanceOf(ProgrammeNotFoundException.class);
        assertThatThrownBy(() -> service.charge(9L)).isInstanceOf(ProgrammeNotFoundException.class);
        assertThatThrownBy(() -> service.ajustements(9L)).isInstanceOf(ProgrammeNotFoundException.class);
    }

    @Test
    void statistiquesChargeEtAjustements() {
        seance(p, le(DEBUT), 45, IntensiteSeance.MODEREE, PLANIFIEE, null);
        AjustementIntensite a = new AjustementIntensite();
        a.setId(3L);
        a.setSens(SensAjustement.BAISSE);
        a.setDateAjustement(LocalDateTime.now());
        a.setSeancesModifiees(2);
        a.setMotif("motif");
        given(ajustements.findByProgrammeIdOrderByIdDesc(66L)).willReturn(List.of(a));

        assertThat(service.statistiques(66L).aVenir()).isEqualTo(1);
        assertThat(service.charge(66L).semaines()).hasSize(2);
        assertThat(service.ajustements(66L)).singleElement()
                .satisfies(r -> assertThat(r.sens()).isEqualTo(SensAjustement.BAISSE));
    }
}
