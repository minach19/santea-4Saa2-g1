package org.example.coaching.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import org.example.coaching.entity.StatutSeance;

/**
 * Corps de PATCH /api/coaching/seances/{id}/statut : le statut et, pour une seance realisee,
 * l'effort ressenti (RPE) qui peut declencher l'ajustement automatique des seances a venir.
 */
public record SeanceStatutRequest(

        @NotNull(message = "statut est obligatoire (PLANIFIEE, REALISEE ou ANNULEE)")
        StatutSeance statut,

        /** Facultatif : effort ressenti (1 a 10), seulement pour une seance REALISEE. */
        @Min(value = 1, message = "rpe doit etre compris entre 1 et 10")
        @Max(value = 10, message = "rpe doit etre compris entre 1 et 10")
        Integer rpe
) {
}
