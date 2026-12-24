package org.example.coaching.dto;

import org.example.coaching.entity.NiveauProgramme;
import org.example.coaching.entity.StatutProgramme;

import java.time.LocalDate;

/**
 * Objectif sportif d'un patient (programme en preparation ou en cours), lu par Nutrition Service
 * pour tenir compte de l'activite physique dans le plan alimentaire. Aucune seance ni donnee de sante.
 */
public record ObjectifSportifResponse(
        Long programmeId,
        String titre,
        String objectifSportif,
        NiveauProgramme niveau,
        StatutProgramme statut,
        LocalDate dateDebut,
        LocalDate dateFin,
        Integer dureeSemaines
) {
}
