package com.santea.servicesantequotidienne.vigilance;

import com.santea.servicesantequotidienne.entity.*;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class DetectionPrecoceTest {

    private static final LocalDate JOUR = LocalDate.of(2026, 12, 27);
    private final List<JourneeSante> journees = new ArrayList<>();
    private final List<SymptomeQuotidien> symptomes = new ArrayList<>();

    private JourneeSante jour(int ilYA, String sommeil, String stress, Integer tension) {
        JourneeSante j = JourneeSante.builder().id(100L - ilYA).userId(1L).date(JOUR.minusDays(ilYA))
                .sommeil(sommeil).stress(stress).humeur("Bonne").tensionSystolique(tension).eauBue(8).build();
        journees.add(j);
        return j;
    }

    private void symptome(JourneeSante j, String nom, String intensite) {
        symptomes.add(SymptomeQuotidien.builder().userId(1L).journeeSante(j).date(j.getDate())
                .symptome(SymptomeList.builder().nomSymptome(nom).build()).intensite(intensite).build());
    }

    private void habitudes() { for (int i = 4; i < 14; i++) jour(i, i % 2 == 0 ? "8 h" : "7 h", "Faible", 120); }

    private Vigilance v() { return DetectionPrecoce.analyser(journees, symptomes, JOUR); }

    @Test
    void sansHistoriquePasDeScore() {
        jour(0, "2 h", "Élevé", 120);
        assertNull(v().score());
        assertEquals(NiveauVigilance.STABLE, v().niveau());
    }

    @Test
    void desJoursHabituelsRestentStables() {
        habitudes();
        for (int i = 0; i < 4; i++) jour(i, i % 2 == 0 ? "7 h" : "8 h", "Faible", 122);
        assertEquals(0, v().score());
        assertTrue(v().signaux().isEmpty());
        assertNull(v().conseil());
    }

    @Test
    void uneSeuleMauvaiseNuitNeSuffitPas() {
        habitudes();
        jour(0, "5 h", "Faible", 120);
        for (int i = 1; i < 4; i++) jour(i, "7 h 30", "Faible", 120);
        assertEquals(NiveauVigilance.STABLE, v().niveau());
    }

    @Test
    void plusieursChangementsDonnentUneAlerteExpliquee() {
        habitudes();
        for (int i = 0; i < 4; i++) symptome(jour(i, "5 h", "Élevé", 120), "Fatigue", "modérée");
        Vigilance v = v();
        assertEquals(NiveauVigilance.ALERTE, v.niveau());
        assertEquals(60, v.score());
        assertEquals(List.of("SYMPTOME_REPETE", "SOMMEIL", "STRESS"), v.signaux().stream().map(Vigilance.Signal::code).toList());
        assertEquals("5 h en moyenne ces derniers jours, contre 7 h 30 d'habitude.", v.signaux().get(1).detail());
        assertEquals(60, v.signaux().stream().mapToInt(Vigilance.Signal::points).sum());
    }

    @Test
    void unSymptomeHabituelNeCompteDoncPas() {
        habitudes();
        journees.forEach(j -> symptome(j, "Mal de dos", "légère"));
        for (int i = 0; i < 4; i++) symptome(jour(i, "8 h", "Faible", 120), "Mal de dos", "légère");
        assertEquals(0, v().score());
    }

    @Test
    void uneDouleurALaPoitrineAlerteMemeSansHistorique() {
        symptome(jour(0, "8 h", "Faible", 120), "Douleur à la poitrine", "forte");
        assertTrue(v().urgence());
        assertEquals(NiveauVigilance.ALERTE, v().niveau());
        assertTrue(v().conseil().contains("190"));
    }

    @Test
    void litLesReponsesLibresSansDeviner() {
        assertEquals(7.5, DetectionPrecoce.heures("7h30"));
        assertEquals(6.5, DetectionPrecoce.heures("6,5 heures"));
        assertNull(DetectionPrecoce.heures("mal dormi"));
        assertEquals(30, DetectionPrecoce.minutes("Marche 30 min"));
        assertEquals(60, DetectionPrecoce.minutes("Sport 1 h"));
        assertEquals(0, DetectionPrecoce.minutes("Repos"));
        assertNull(DetectionPrecoce.minutes("un peu"));
    }
}
