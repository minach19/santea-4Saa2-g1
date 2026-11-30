package com.santea.nutrition.dto;

import java.time.LocalDate;

public record ProgrammeSportifResponse(
        Long id,
        Long patientId,
        Long coachId,
        String titre,
        String description,
        String objectifSportif,
        String niveau,
        LocalDate dateDebut,
        LocalDate dateFin,
        Integer dureeSemaines,
        String statut
) {
}