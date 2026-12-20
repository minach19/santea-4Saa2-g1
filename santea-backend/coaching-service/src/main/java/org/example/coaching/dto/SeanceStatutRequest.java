package org.example.coaching.dto;

import jakarta.validation.constraints.NotNull;
import org.example.coaching.entity.StatutSeance;

/**
 * Corps de PATCH /api/coaching/seances/{id}/statut : seul le statut change.
 */
public record SeanceStatutRequest(

        @NotNull(message = "statut est obligatoire (PLANIFIEE, REALISEE ou ANNULEE)")
        StatutSeance statut
) {
}
