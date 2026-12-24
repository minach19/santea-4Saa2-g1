package org.example.coaching.dto;

import org.example.coaching.entity.NiveauProgramme;
import org.example.coaching.entity.StatutProgramme;

import java.time.LocalDate;

/**
 * Donnees renvoyees au client pour un programme sportif (jamais l'entite JPA elle-meme).
 */
public record ProgrammeResponse(
        Long id,
        Long patientId,
        Long coachId,
        String titre,
        String description,
        String objectifSportif,
        NiveauProgramme niveau,
        LocalDate dateDebut,
        LocalDate dateFin,
        Integer dureeSemaines,
        StatutProgramme statut
) {
}
