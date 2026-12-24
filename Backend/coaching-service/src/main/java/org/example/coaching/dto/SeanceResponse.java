package org.example.coaching.dto;

import org.example.coaching.entity.IntensiteSeance;
import org.example.coaching.entity.StatutSeance;

import java.time.LocalDateTime;

/**
 * Donnees renvoyees au client pour une seance (jamais l'entite JPA elle-meme).
 * Le programme est represente par son seul identifiant.
 */
public record SeanceResponse(
        Long id,
        Long programmeId,
        String titre,
        String description,
        LocalDateTime datePrevue,
        Integer duree,
        IntensiteSeance intensite,
        StatutSeance statut,
        Integer rpe
) {
}
