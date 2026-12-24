package org.example.coaching.service;

import org.example.coaching.dto.ChargeEntrainementResponse;
import org.example.coaching.dto.ChargeEntrainementResponse.AlerteCharge;
import org.example.coaching.dto.ChargeEntrainementResponse.SemaineCharge;
import org.example.coaching.dto.StatistiquesProgrammeResponse;
import org.example.coaching.dto.StatistiquesProgrammeResponse.EtatProgression;
import org.example.coaching.entity.ProgrammeSportif;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;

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

/** Statistiques de progression et charge d'entrainement : fonctions pures. */
class CalculSuiviTest {

    // ---------------------------------------------------------------- statistiques

    @Test
    void compteLesSeancesEtLeTauxDeRealisation() {
        ProgrammeSportif p = programme(LUNDI, LUNDI.plusDays(27)); // 4 semaines
        seance(p, le(LUNDI), 45, MODEREE, REALISEE, 6);
        seance(p, le(LUNDI.plusDays(2)), 30, FAIBLE, REALISEE, 8);
        seance(p, le(LUNDI.plusDays(4)), 45, MODEREE, PLANIFIEE, null);   // passee : manquee
        seance(p, le(LUNDI.plusDays(5)), 60, ELEVEE, ANNULEE, null);
        seance(p, le(LUNDI.plusDays(9)), 45, MODEREE, PLANIFIEE, null);   // a venir

        StatistiquesProgrammeResponse s = CalculSuivi.statistiques(p, p.getSeances(), le(LUNDI.plusDays(6)));

        assertThat(s.totalSeances()).isEqualTo(5);
        assertThat(s.realisees()).isEqualTo(2);
        assertThat(s.manquees()).isEqualTo(1);
        assertThat(s.annulees()).isEqualTo(1);
        assertThat(s.aVenir()).isEqualTo(1);
        assertThat(s.tauxRealisation()).isEqualTo(67);
        assertThat(s.minutesRealisees()).isEqualTo(75);
        assertThat(s.minutesPrevues()).isEqualTo(165);
        assertThat(s.avancementTemps()).isEqualTo(25);      // 7 jours sur 28
        assertThat(s.avancementReel()).isEqualTo(50);       // 2 realisees sur 4 non annulees
        assertThat(s.etat()).isEqualTo(EtatProgression.EN_AVANCE);
        assertThat(s.rpeMoyen()).isEqualTo(7.0);
    }

    @Test
    void enRetardQuandLesSeancesNeSuiventPasLeCalendrier() {
        ProgrammeSportif p = programme(LUNDI, LUNDI.plusDays(13)); // 2 semaines
        seance(p, le(LUNDI), 45, MODEREE, PLANIFIEE, null);
        seance(p, le(LUNDI.plusDays(2)), 45, MODEREE, PLANIFIEE, null);
        seance(p, le(LUNDI.plusDays(4)), 45, MODEREE, REALISEE, null);
        seance(p, le(LUNDI.plusDays(11)), 45, MODEREE, PLANIFIEE, null);

        StatistiquesProgrammeResponse s = CalculSuivi.statistiques(p, p.getSeances(), le(LUNDI.plusDays(10)));

        assertThat(s.avancementTemps()).isEqualTo(78);
        assertThat(s.avancementReel()).isEqualTo(25);
        assertThat(s.etat()).isEqualTo(EtatProgression.EN_RETARD);
        assertThat(s.message()).contains("en retard");
        assertThat(s.rpeMoyen()).isNull();
    }

    @Test
    void programmeNonCommenceOuSansSeance() {
        ProgrammeSportif p = programme(LUNDI, LUNDI.plusDays(13));

        assertThat(CalculSuivi.statistiques(p, p.getSeances(), le(LUNDI.minusDays(3))).etat())
                .isEqualTo(EtatProgression.NON_COMMENCE);
        StatistiquesProgrammeResponse vide = CalculSuivi.statistiques(p, p.getSeances(), le(LUNDI.plusDays(1)));
        assertThat(vide.etat()).isEqualTo(EtatProgression.SANS_SEANCE);
        assertThat(vide.tauxRealisation()).isNull();
    }

    @Test
    void sansDateDeFinLaPeriodeVientDeLaDuree() {
        ProgrammeSportif p = programme(LUNDI, null);
        p.setDureeSemaines(2);
        assertThat(CalculSuivi.fin(p)).isEqualTo(LUNDI.plusDays(13));
    }

    // ---------------------------------------------------------------- charge

    @Test
    void chargeParSemaineEtAlerteDeSurentrainement() {
        ProgrammeSportif p = programme(LUNDI, LUNDI.plusDays(20)); // 3 semaines
        // semaine 1 : 2 x 45 min moderee = 180
        seance(p, le(LUNDI), 45, MODEREE, REALISEE, 5);
        seance(p, le(LUNDI.plusDays(2)), 45, MODEREE, PLANIFIEE, null);
        // semaine 2 : 200 (+11 %) ; la seance annulee ne compte pas
        seance(p, le(LUNDI.plusDays(7)), 40, ELEVEE, PLANIFIEE, null);
        seance(p, le(LUNDI.plusDays(9)), 80, FAIBLE, PLANIFIEE, null);
        seance(p, le(LUNDI.plusDays(10)), 60, ELEVEE, ANNULEE, null);
        // semaine 3 : 300 (+50 %)
        seance(p, le(LUNDI.plusDays(14)), 60, ELEVEE, PLANIFIEE, null);
        seance(p, le(LUNDI.plusDays(16)), 60, MODEREE, PLANIFIEE, null);

        ChargeEntrainementResponse c = CalculSuivi.charge(p, p.getSeances(), LUNDI.plusDays(1));

        assertThat(c.semaines()).extracting(SemaineCharge::chargePrevue).containsExactly(180, 200, 300);
        assertThat(c.semaines()).extracting(SemaineCharge::chargeRealisee).containsExactly(90, 0, 0);
        assertThat(c.semaines()).extracting(SemaineCharge::variation).containsExactly(null, 11, 50);
        assertThat(c.semaines()).extracting(SemaineCharge::alerte)
                .containsExactly(null, AlerteCharge.NORMALE, AlerteCharge.SURENTRAINEMENT);
        assertThat(c.semaines().get(0).enCours()).isTrue();
        assertThat(c.alerte()).isEqualTo(AlerteCharge.SURENTRAINEMENT);
        assertThat(c.semaineAlerte()).isEqualTo(3);
        assertThat(c.message()).contains("surentraînement", "semaine 3", "+50 %");
    }

    @Test
    void baisseDActiviteMaisPasPourUneDerniereSemaineIncomplete() {
        ProgrammeSportif p = programme(LUNDI, LUNDI.plusDays(16)); // 2 semaines + 3 jours
        seance(p, le(LUNDI), 60, ELEVEE, PLANIFIEE, null);           // 180
        seance(p, le(LUNDI.plusDays(7)), 30, FAIBLE, PLANIFIEE, null); // 30 : -83 %
        seance(p, le(LUNDI.plusDays(14)), 10, FAIBLE, PLANIFIEE, null); // 10 : semaine incomplete

        // semaine 2 encore a venir : pas encore une baisse
        assertThat(CalculSuivi.charge(p, p.getSeances(), LUNDI).alerte()).isNull();

        ChargeEntrainementResponse c = CalculSuivi.charge(p, p.getSeances(), LUNDI.plusDays(8));

        assertThat(c.semaines()).extracting(SemaineCharge::alerte)
                .containsExactly(null, AlerteCharge.BAISSE_ACTIVITE, AlerteCharge.NORMALE);
        assertThat(c.alerte()).isEqualTo(AlerteCharge.BAISSE_ACTIVITE);
        assertThat(c.semaineAlerte()).isEqualTo(2);
    }

    @Test
    void lesAlertesDesSemainesPasseesNeSontPlusSignalees() {
        ProgrammeSportif p = programme(LUNDI, LUNDI.plusDays(20));
        seance(p, le(LUNDI), 30, FAIBLE, REALISEE, null);
        seance(p, le(LUNDI.plusDays(7)), 60, ELEVEE, REALISEE, null); // +500 % en semaine 2
        seance(p, le(LUNDI.plusDays(14)), 60, ELEVEE, PLANIFIEE, null);

        ChargeEntrainementResponse c = CalculSuivi.charge(p, p.getSeances(), LUNDI.plusDays(15));

        assertThat(c.semaines().get(1).alerte()).isEqualTo(AlerteCharge.SURENTRAINEMENT);
        assertThat(c.alerte()).isNull();
        assertThat(c.message()).contains("aucune alerte");
    }

    @Test
    void premiereSemaineSansComparaison() {
        ProgrammeSportif p = programme(LUNDI, LUNDI.plusDays(6));
        seance(p, le(LUNDI), 30, FAIBLE, PLANIFIEE, null);
        ChargeEntrainementResponse c = CalculSuivi.charge(p, p.getSeances(), LocalDate.of(2026, 12, 1));
        assertThat(c.semaines()).hasSize(1);
        assertThat(c.semaines().get(0).variation()).isNull();
        assertThat(c.alerte()).isNull();
    }
}
