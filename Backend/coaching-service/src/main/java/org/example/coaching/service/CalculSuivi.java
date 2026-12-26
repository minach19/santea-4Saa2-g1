package org.example.coaching.service;

import org.example.coaching.dto.ChargeEntrainementResponse;
import org.example.coaching.dto.ChargeEntrainementResponse.AlerteCharge;
import org.example.coaching.dto.ChargeEntrainementResponse.SemaineCharge;
import org.example.coaching.dto.StatistiquesProgrammeResponse;
import org.example.coaching.dto.StatistiquesProgrammeResponse.EtatProgression;
import org.example.coaching.entity.IntensiteSeance;
import org.example.coaching.entity.ProgrammeSportif;
import org.example.coaching.entity.Seance;
import org.example.coaching.entity.StatutSeance;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.OptionalDouble;

/**
 * Statistiques de progression et charge d'entrainement d'un programme (fonctions pures, sans Spring ni base).
 */
public final class CalculSuivi {

    /** Ecart (en points de %) entre avancement reel et avancement dans le temps au-dela duquel on est en retard/avance. */
    static final int ECART_TOLERE = 15;
    /** Hausse de charge d'une semaine a l'autre au-dela de laquelle on signale un risque de surentrainement. */
    static final int HAUSSE_MAX = 20;
    /**
     * Baisse de charge d'une semaine a l'autre au-dela de laquelle on signale une baisse d'activite
     * (semaine commencee et complete seulement : une semaine future vide n'est pas encore une baisse).
     */
    static final int BAISSE_MAX = 40;
    private static final int SEMAINES_MAX = 104;

    private CalculSuivi() {
    }

    public static int coefficient(IntensiteSeance intensite) {
        return switch (intensite) {
            case FAIBLE -> 1;
            case MODEREE -> 2;
            case ELEVEE -> 3;
        };
    }

    public static int charge(Seance seance) {
        return seance.getDuree() * coefficient(seance.getIntensite());
    }

    /** Dernier jour du programme : sa date de fin, sinon deduit de la duree en semaines. */
    public static LocalDate fin(ProgrammeSportif programme) {
        if (programme.getDateFin() != null) {
            return programme.getDateFin();
        }
        int semaines = programme.getDureeSemaines() == null ? 1 : Math.max(1, programme.getDureeSemaines());
        return programme.getDateDebut().plusWeeks(semaines).minusDays(1);
    }

    // ---------------------------------------------------------------- statistiques

    public static StatistiquesProgrammeResponse statistiques(ProgrammeSportif programme, List<Seance> seances,
                                                             LocalDateTime maintenant) {
        int realisees = 0, manquees = 0, annulees = 0, aVenir = 0, minutesRealisees = 0, minutesPrevues = 0;
        for (Seance s : seances) {
            switch (s.getStatut()) {
                case REALISEE -> {
                    realisees++;
                    minutesRealisees += s.getDuree();
                }
                case ANNULEE -> annulees++;
                case PLANIFIEE -> {
                    if (s.getDatePrevue().isBefore(maintenant)) {
                        manquees++;
                    } else {
                        aVenir++;
                    }
                }
            }
            if (s.getStatut() != StatutSeance.ANNULEE) {
                minutesPrevues += s.getDuree();
            }
        }
        int nonAnnulees = seances.size() - annulees;
        Integer taux = realisees + manquees == 0 ? null : pourcent(realisees, realisees + manquees);
        int avancementReel = nonAnnulees == 0 ? 0 : pourcent(realisees, nonAnnulees);

        LocalDate aujourdhui = maintenant.toLocalDate();
        LocalDate debut = programme.getDateDebut();
        LocalDate fin = fin(programme);
        long totalJours = ChronoUnit.DAYS.between(debut, fin) + 1;
        long ecoules = aujourdhui.isBefore(debut) ? 0
                : Math.min(totalJours, ChronoUnit.DAYS.between(debut, aujourdhui) + 1);
        int avancementTemps = (int) (ecoules * 100 / totalJours);

        EtatProgression etat;
        String message;
        if (aujourdhui.isBefore(debut)) {
            etat = EtatProgression.NON_COMMENCE;
            message = "Le programme commence le " + debut + ".";
        } else if (nonAnnulees == 0) {
            etat = EtatProgression.SANS_SEANCE;
            message = "Aucune séance planifiée : générez le planning ou ajoutez des séances.";
        } else if (avancementReel < avancementTemps - ECART_TOLERE) {
            etat = EtatProgression.EN_RETARD;
            message = "Programme en retard : " + avancementReel + " % des séances réalisées pour "
                    + avancementTemps + " % de la période écoulée.";
        } else if (avancementReel > avancementTemps + ECART_TOLERE) {
            etat = EtatProgression.EN_AVANCE;
            message = "Programme en avance sur le calendrier.";
        } else {
            etat = EtatProgression.DANS_LES_TEMPS;
            message = "Programme dans les temps.";
        }

        OptionalDouble moyenne = seances.stream()
                .filter(s -> s.getStatut() == StatutSeance.REALISEE && s.getRpe() != null)
                .mapToInt(Seance::getRpe).average();
        Double rpeMoyen = moyenne.isPresent() ? Math.round(moyenne.getAsDouble() * 10) / 10.0 : null;

        return new StatistiquesProgrammeResponse(programme.getId(), seances.size(), realisees, manquees, annulees,
                aVenir, taux, minutesRealisees, minutesPrevues, avancementTemps, avancementReel, etat, message, rpeMoyen);
    }

    // ---------------------------------------------------------------- charge

    public static ChargeEntrainementResponse charge(ProgrammeSportif programme, List<Seance> seances, LocalDate aujourdhui) {
        LocalDate debut = programme.getDateDebut();
        LocalDate fin = fin(programme);
        for (Seance s : seances) {
            LocalDate jour = s.getDatePrevue().toLocalDate();
            if (jour.isAfter(fin)) {
                fin = jour;
            }
        }
        List<SemaineCharge> semaines = new ArrayList<>();
        Integer precedente = null;
        int numero = 1;
        for (LocalDate d = debut; !d.isAfter(fin) && numero <= SEMAINES_MAX; d = d.plusWeeks(1), numero++) {
            LocalDate debutSemaine = d;
            LocalDate finSemaine = d.plusDays(6).isAfter(fin) ? fin : d.plusDays(6);
            boolean complete = ChronoUnit.DAYS.between(debutSemaine, finSemaine) == 6;
            int prevue = 0, realisee = 0;
            for (Seance s : seances) {
                LocalDate jour = s.getDatePrevue().toLocalDate();
                if (jour.isBefore(debutSemaine) || jour.isAfter(finSemaine) || s.getStatut() == StatutSeance.ANNULEE) {
                    continue;
                }
                prevue += charge(s);
                if (s.getStatut() == StatutSeance.REALISEE) {
                    realisee += charge(s);
                }
            }
            Integer variation = null;
            AlerteCharge alerte = null;
            if (precedente != null && precedente > 0) {
                variation = (int) Math.round((prevue - precedente) * 100.0 / precedente);
                if (variation > HAUSSE_MAX) {
                    alerte = AlerteCharge.SURENTRAINEMENT;
                } else if (variation < -BAISSE_MAX && complete && !debutSemaine.isAfter(aujourdhui)) {
                    alerte = AlerteCharge.BAISSE_ACTIVITE;
                } else {
                    alerte = AlerteCharge.NORMALE;
                }
            }
            boolean enCours = !aujourdhui.isBefore(debutSemaine) && !aujourdhui.isAfter(finSemaine);
            semaines.add(new SemaineCharge(numero, debutSemaine, finSemaine, prevue, realisee, variation, alerte, enCours));
            precedente = prevue;
        }

        SemaineCharge alerte = premiereAlerte(semaines, aujourdhui, AlerteCharge.SURENTRAINEMENT);
        if (alerte == null) {
            alerte = premiereAlerte(semaines, aujourdhui, AlerteCharge.BAISSE_ACTIVITE);
        }
        String message;
        if (alerte == null) {
            message = "Charge d'entraînement régulière : aucune alerte.";
        } else if (alerte.alerte() == AlerteCharge.SURENTRAINEMENT) {
            message = "Risque de surentraînement en semaine " + alerte.numero() + " : charge +" + alerte.variation()
                    + " % par rapport à la semaine précédente (maximum conseillé +" + HAUSSE_MAX + " %).";
        } else {
            message = "Baisse d'activité en semaine " + alerte.numero() + " : charge " + alerte.variation()
                    + " % par rapport à la semaine précédente.";
        }
        return new ChargeEntrainementResponse(programme.getId(), semaines,
                alerte == null ? null : alerte.alerte(), alerte == null ? null : alerte.numero(), message);
    }

    /** Premiere semaine (en cours ou a venir) portant l'alerte demandee. */
    private static SemaineCharge premiereAlerte(List<SemaineCharge> semaines, LocalDate aujourdhui, AlerteCharge type) {
        return semaines.stream()
                .filter(s -> !s.fin().isBefore(aujourdhui))
                .filter(s -> s.alerte() == type)
                .findFirst().orElse(null);
    }

    private static int pourcent(int partie, int total) {
        return (int) Math.round(partie * 100.0 / total);
    }
}
