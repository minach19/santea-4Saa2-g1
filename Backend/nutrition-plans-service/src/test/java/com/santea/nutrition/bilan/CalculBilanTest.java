package com.santea.nutrition.bilan;

import com.santea.nutrition.bilan.Bilan.Constat;
import com.santea.nutrition.bilan.Bilan.Statut;
import com.santea.nutrition.entities.PlanNutritionnel;
import com.santea.nutrition.entities.RepasPlanifie;
import com.santea.nutrition.enums.TypeRepas;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class CalculBilanTest {

    private static final LocalDate JOUR = LocalDate.of(2026, 12, 27);

    /** 21 jours : calories fixes, poids qui varie de kgParJour avec une petite oscillation. */
    private List<MesureNutrition> mesures(int calories, double kgParJour) {
        List<MesureNutrition> l = new ArrayList<>();
        for (int i = 20; i >= 0; i--)
            l.add(new MesureNutrition(1L, JOUR.minusDays(i), calories, 70 - kgParJour * i + (i % 2 == 0 ? 0.1 : -0.1)));
        return l;
    }

    private PlanNutritionnel plan(String objectif, int... calories) {
        PlanNutritionnel p = new PlanNutritionnel();
        p.setTitre("Plan");
        p.setObjectifNutritionnel(objectif);
        p.setDateDebut(JOUR.minusDays(20));
        p.setDateFin(JOUR.plusDays(28));
        for (int i = 0; i < calories.length; i++) {
            RepasPlanifie r = new RepasPlanifie();
            r.setTypeRepas(TypeRepas.values()[i]);
            r.setCaloriesEstimees(calories[i]);
            p.getRepas().add(r);
        }
        return p;
    }

    private List<String> codes(Bilan b) { return b.constats().stream().map(Constat::code).toList(); }

    @Test
    void sansAssezDeJoursPasDeBilan() {
        Bilan b = CalculBilan.calculer(mesures(2000, 0).subList(15, 21), null, JOUR);
        assertEquals(Statut.INSUFFISANT, b.statut());
        assertEquals(5, b.joursCalories());
        assertNull(b.besoinEstime());
    }

    @Test
    void estimeLeBesoinReelEtPrevoitLePoids() {
        // -0,05 kg/jour x 7700 = 385 kcal de deficit : besoin proche de 2400.
        Bilan b = CalculBilan.calculer(mesures(2000, -0.05), plan("Perte de poids", 500, 800, 700), JOUR);
        assertEquals(2400, b.besoinEstime());
        assertEquals(-0.35, b.kgParSemaine(), 0.06);
        assertEquals(68.6, b.poidsPrevu(), 0.2);
        assertEquals(Statut.BONNE_VOIE, b.statut());
        assertEquals(List.of("PLAN_SUIVI", "OBJECTIF_OK"), codes(b));
    }

    @Test
    void lesVariationsNormalesDuPoidsNeComptentPas() {
        Bilan b = CalculBilan.calculer(mesures(2000, 0), null, JOUR);
        assertEquals(0, b.kgParSemaine());
        assertEquals(2000, b.besoinEstime());
        assertEquals(Statut.BONNE_VOIE, b.statut());
    }

    @Test
    void planSuiviSansResultatProposeDAdapterLePlan() {
        Bilan b = CalculBilan.calculer(mesures(2000, 0), plan("Perdre 3 kg", 500, 800, 700), JOUR);
        assertEquals(Statut.A_AJUSTER, b.statut());
        assertTrue(codes(b).contains("PLAN_A_ADAPTER"));
        assertTrue(b.conseil().contains("lui seul"));
    }

    @Test
    void planNonSuiviNAccusePasLePlan() {
        Bilan b = CalculBilan.calculer(mesures(1900, 0), plan("Prise de masse musculaire", 550, 850, 800), JOUR);
        assertEquals(List.of("ECART_PLAN", "OBJECTIF_LOIN"), codes(b));
        assertTrue(b.constats().get(0).detail().contains("−14 %"));
    }

    @Test
    void uneperteTropRapideAlerteMemeSiLeButEstDePerdre() {
        Bilan b = CalculBilan.calculer(mesures(1500, -0.15), plan("Perte de poids", 400, 600, 500), JOUR);
        assertEquals(Statut.ALERTE, b.statut());
        assertEquals("PERTE_RAPIDE", codes(b).get(0));
    }

    @Test
    void unPlanIncompletNEstPasCompare() {
        assertNull(CalculBilan.caloriesDuPlan(plan("x", 500, 800)));
        PlanNutritionnel p = plan("x", 500, 800, 700, 150);
        assertEquals(2150, CalculBilan.caloriesDuPlan(p));
        p.getRepas().get(1).setCaloriesEstimees(null);
        assertNull(CalculBilan.caloriesDuPlan(p));
    }

    @Test
    void unObjectifAmbiguEstIgnore() {
        assertEquals(CalculBilan.Objectif.INCONNU, CalculBilan.lireObjectif(plan("Éviter la perte de poids")));
        assertEquals(CalculBilan.Objectif.INCONNU, CalculBilan.lireObjectif(plan("Mieux manger")));
        assertEquals(CalculBilan.Objectif.PRISE, CalculBilan.lireObjectif(plan("Prise de masse")));
    }
}
