package org.example.coaching.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.example.coaching.entity.IntensiteSeance;
import org.example.coaching.entity.StatutSeance;

import java.time.LocalDateTime;

/**
 * Donnees recues pour creer (POST) ou modifier (PUT) une seance.
 * Le programme n'est pas dans le corps : il est donne par l'URL a la creation
 * (POST /api/coaching/programmes/{id}/seances) et ne change pas ensuite.
 *
 * @param datePrevue date et heure prevues, format ISO 8601 (ex. 2026-12-01T18:30:00),
 *                   comprise dans la periode du programme
 * @param duree      duree en minutes
 * @param statut     facultatif : PLANIFIEE par defaut a la creation,
 *                   conserve tel quel lors d'une modification s'il est absent.
 */
public record SeanceRequest(

        @NotBlank(message = "titre ne doit pas etre vide")
        @Size(max = 150, message = "titre ne doit pas depasser 150 caracteres")
        String titre,

        @Size(max = 1000, message = "description ne doit pas depasser 1000 caracteres")
        String description,

        @NotNull(message = "datePrevue est obligatoire")
        LocalDateTime datePrevue,

        @NotNull(message = "duree est obligatoire")
        @Positive(message = "duree doit etre strictement positive")
        Integer duree,

        @NotNull(message = "intensite est obligatoire (FAIBLE, MODEREE ou ELEVEE)")
        IntensiteSeance intensite,

        StatutSeance statut
) {
}
