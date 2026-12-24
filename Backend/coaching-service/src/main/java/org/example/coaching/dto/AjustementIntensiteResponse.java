package org.example.coaching.dto;

import org.example.coaching.entity.SensAjustement;

import java.time.LocalDateTime;

/** Ajustement automatique d'intensite (GET /api/coaching/programmes/{id}/ajustements). */
public record AjustementIntensiteResponse(
        Long id,
        LocalDateTime dateAjustement,
        SensAjustement sens,
        Integer rpePrecedent,
        Integer rpeDernier,
        Integer seancesModifiees,
        String motif
) {
}
