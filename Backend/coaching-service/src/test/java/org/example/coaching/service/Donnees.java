package org.example.coaching.service;

import org.example.coaching.entity.IntensiteSeance;
import org.example.coaching.entity.NiveauProgramme;
import org.example.coaching.entity.ProgrammeSportif;
import org.example.coaching.entity.Seance;
import org.example.coaching.entity.StatutProgramme;
import org.example.coaching.entity.StatutSeance;

import java.time.LocalDate;
import java.time.LocalDateTime;

/** Petites fabriques d'entites pour les tests des fonctions metier avancees. */
final class Donnees {

    /** Lundi 4 janvier 2027. */
    static final LocalDate LUNDI = LocalDate.of(2027, 1, 4);

    private Donnees() {
    }

    static ProgrammeSportif programme(LocalDate debut, LocalDate fin) {
        ProgrammeSportif p = new ProgrammeSportif();
        p.setId(66L);
        p.setPatientId(1L);
        p.setCoachId(4L);
        p.setTitre("Programme");
        p.setObjectifSportif("Endurance");
        p.setNiveau(NiveauProgramme.DEBUTANT);
        p.setDateDebut(debut);
        p.setDateFin(fin);
        p.setDureeSemaines(4);
        p.setStatut(StatutProgramme.EN_COURS);
        return p;
    }

    static Seance seance(ProgrammeSportif p, LocalDateTime date, int duree, IntensiteSeance intensite,
                         StatutSeance statut, Integer rpe) {
        Seance s = new Seance();
        s.setId((long) (p.getSeances().size() + 1));
        s.setTitre("S");
        s.setDatePrevue(date);
        s.setDuree(duree);
        s.setIntensite(intensite);
        s.setStatut(statut);
        s.setRpe(rpe);
        p.addSeance(s);
        return s;
    }

    static LocalDateTime le(LocalDate jour) {
        return jour.atTime(18, 0);
    }
}
