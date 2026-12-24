package org.example.coaching.service;

import org.example.coaching.entity.AdaptationRegime;
import org.example.coaching.entity.CategorieRegime;
import org.example.coaching.entity.IntensiteSeance;
import org.example.coaching.entity.NiveauProgramme;
import org.example.coaching.service.PlanificateurSeances.Parametres;
import org.example.coaching.service.PlanificateurSeances.Planning;
import org.example.coaching.service.PlanificateurSeances.SeancePrevue;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.example.coaching.service.Donnees.LUNDI;

/** Generation automatique du planning : fonction pure. */
class PlanificateurSeancesTest {

    private static Parametres rythme(int n, IntensiteSeance i) {
        return new Parametres(n, i, "Cardio", "test");
    }

    @Test
    void troisParSemaineLundiMercrediVendrediSurDeuxSemaines() {
        Planning p = PlanificateurSeances.planifier(LUNDI, LUNDI.plusDays(13), rythme(3, IntensiteSeance.MODEREE), Set.of());

        assertThat(p.seances()).hasSize(6);
        assertThat(p.seances()).extracting(s -> s.datePrevue().getDayOfWeek())
                .containsExactly(DayOfWeek.MONDAY, DayOfWeek.WEDNESDAY, DayOfWeek.FRIDAY,
                        DayOfWeek.MONDAY, DayOfWeek.WEDNESDAY, DayOfWeek.FRIDAY);
        assertThat(p.seances()).allSatisfy(s -> {
            assertThat(s.duree()).isEqualTo(45);
            assertThat(s.datePrevue().toLocalTime()).isEqualTo(PlanificateurSeances.HEURE_SEANCE);
            assertThat(s.titre()).isEqualTo("Cardio");
            assertThat(s.description()).contains("3 par semaine", "modérée");
        });
    }

    @ParameterizedTest
    @CsvSource({"FAIBLE, 30", "MODEREE, 45", "ELEVEE, 60"})
    void dureeSelonIntensite(IntensiteSeance intensite, int minutes) {
        assertThat(PlanificateurSeances.dureeSelonIntensite(intensite)).isEqualTo(minutes);
    }

    @Test
    void auPlusSixSeancesEtLeDimancheResteLibre() {
        Planning p = PlanificateurSeances.planifier(LUNDI, LUNDI.plusDays(6), rythme(9, IntensiteSeance.FAIBLE), Set.of());

        assertThat(p.seances()).hasSize(6);
        assertThat(p.seances()).noneMatch(s -> s.datePrevue().getDayOfWeek() == DayOfWeek.SUNDAY);
    }

    @Test
    void jamaisDeuxSeancesEleveesDeSuite() {
        // 5 par semaine : lun, mar, mer, ven, sam
        Planning p = PlanificateurSeances.planifier(LUNDI, LUNDI.plusDays(6), rythme(5, IntensiteSeance.ELEVEE), Set.of());

        assertThat(p.seances()).extracting(SeancePrevue::intensite).containsExactly(
                IntensiteSeance.ELEVEE, IntensiteSeance.MODEREE, IntensiteSeance.ELEVEE,
                IntensiteSeance.ELEVEE, IntensiteSeance.MODEREE);
        assertThat(p.seances()).extracting(SeancePrevue::duree).containsExactly(60, 45, 60, 60, 45);
    }

    @Test
    void lesJoursDejaOccupesNeSontPasTouches() {
        LocalDate mercredi = LUNDI.plusDays(2);
        Planning p = PlanificateurSeances.planifier(LUNDI, LUNDI.plusDays(6), rythme(3, IntensiteSeance.FAIBLE),
                Set.of(mercredi));

        assertThat(p.joursDejaOccupes()).isEqualTo(1);
        assertThat(p.seances()).extracting(s -> s.datePrevue().toLocalDate()).containsExactly(LUNDI, LUNDI.plusDays(4));
    }

    @Test
    void periodeCommencantEnMilieuDeSemaine() {
        Planning p = PlanificateurSeances.planifier(LUNDI.plusDays(3), LUNDI.plusDays(6), rythme(3, IntensiteSeance.FAIBLE),
                Set.of());
        assertThat(p.seances()).extracting(s -> s.datePrevue().getDayOfWeek()).containsExactly(DayOfWeek.FRIDAY);
    }

    @Test
    void parametresDepuisLAdaptationAuRegime() {
        AdaptationRegime a = new AdaptationRegime();
        a.setSeancesParSemaine(5);
        a.setIntensiteConseillee(IntensiteSeance.MODEREE);
        a.setCategorie(CategorieRegime.PERTE_DE_POIDS);
        a.setPlanNutritionnelId(154L);

        Parametres p = PlanificateurSeances.depuisAdaptation(a);

        assertThat(p.seancesParSemaine()).isEqualTo(5);
        assertThat(p.intensite()).isEqualTo(IntensiteSeance.MODEREE);
        assertThat(p.titre()).isEqualTo("Cardio et endurance");
        assertThat(p.source()).contains("154");
    }

    @ParameterizedTest
    @CsvSource({"DEBUTANT, 3, FAIBLE", "INTERMEDIAIRE, 4, MODEREE", "AVANCE, 5, ELEVEE"})
    void sansPlanNutritionnelRythmeSelonLeNiveau(NiveauProgramme niveau, int rythme, IntensiteSeance intensite) {
        Parametres p = PlanificateurSeances.selonNiveau(niveau, "Endurance");
        assertThat(p.seancesParSemaine()).isEqualTo(rythme);
        assertThat(p.intensite()).isEqualTo(intensite);
        assertThat(p.titre()).isEqualTo("Entraînement : Endurance");
    }
}
