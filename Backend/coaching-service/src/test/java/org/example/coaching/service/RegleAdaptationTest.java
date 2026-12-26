package org.example.coaching.service;

import org.example.coaching.dto.PlanNutritionnelResponse;
import org.example.coaching.dto.RepasPlanifieResponse;
import org.example.coaching.entity.CategorieRegime;
import org.example.coaching.entity.IntensiteSeance;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** Regle « objectif nutritionnel -> adaptation sportive » : fonction pure, sans Spring. */
class RegleAdaptationTest {

    private static PlanNutritionnelResponse plan(String objectif, Integer... calories) {
        List<RepasPlanifieResponse> repas = java.util.Arrays.stream(calories)
                .map(c -> new RepasPlanifieResponse(1L, 12L, "Repas", "DEJEUNER", null, c, LocalTime.NOON))
                .toList();
        return new PlanNutritionnelResponse(12L, 7L, 3L, "Plan", null, LocalDate.of(2026, 12, 1),
                LocalDate.of(2026, 12, 31), objectif, "ACTIF", repas);
    }

    @ParameterizedTest
    @CsvSource({
            "Perte de poids, PERTE_DE_POIDS",
            "MINCEUR progressive, PERTE_DE_POIDS",
            "perte de masse grasse, PERTE_DE_POIDS",
            "Prise de masse musculaire, PRISE_DE_MASSE",
            "prise de poids, PRISE_DE_MASSE",
            "Equilibrer la glycémie, SANTE_METABOLIQUE",
            "Réduire le cholestérol, SANTE_METABOLIQUE",
            "Énergie et bien-être, EQUILIBRE",
            "'', EQUILIBRE"
    })
    void categorieSelonLObjectif(String objectif, CategorieRegime attendue) {
        assertThat(RegleAdaptation.categorie(objectif)).isEqualTo(attendue);
    }

    @Test
    void objectifAbsentDonneUnProgrammeMixte() {
        assertThat(RegleAdaptation.categorie(null)).isEqualTo(CategorieRegime.EQUILIBRE);
    }

    @Test
    void perteDePoidsCardioModereCinqSeances() {
        RegleAdaptation.Adaptation a = RegleAdaptation.appliquer(plan("Perte de poids", 400, 600, 500));

        assertThat(a.categorie()).isEqualTo(CategorieRegime.PERTE_DE_POIDS);
        assertThat(a.intensite()).isEqualTo(IntensiteSeance.MODEREE);
        assertThat(a.seancesParSemaine()).isEqualTo(5);
        assertThat(a.caloriesJournalieres()).isEqualTo(1500);
        assertThat(a.recommandation()).contains("Cardio").contains("1500 kcal");
    }

    @Test
    void priseDeMasseIntenseSaufSiApportTropFaible() {
        assertThat(RegleAdaptation.appliquer(plan("Prise de masse", 900, 1100)).intensite())
                .isEqualTo(IntensiteSeance.ELEVEE);

        RegleAdaptation.Adaptation faible = RegleAdaptation.appliquer(plan("Prise de masse", 500, 600));
        assertThat(faible.intensite()).isEqualTo(IntensiteSeance.MODEREE);
        assertThat(faible.recommandation()).contains("Apport du plan faible (1100 kcal");
    }

    @Test
    void sansCaloriesPasDeTotal() {
        RegleAdaptation.Adaptation a = RegleAdaptation.appliquer(plan("Equilibre"));
        assertThat(a.caloriesJournalieres()).isNull();
        assertThat(a.seancesParSemaine()).isEqualTo(3);
        assertThat(a.recommandation()).doesNotContain("kcal");
    }
}
