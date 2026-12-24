package org.example.coaching.dto;

import java.time.LocalTime;

/**
 * Repas d'un plan nutritionnel, tel que renvoye par Nutrition Service.
 * @param typeRepas texte (PETIT_DEJEUNER, DEJEUNER, DINER, COLLATION)
 */
public record RepasPlanifieResponse(
        Long id,
        Long planId,
        String nomRepas,
        String typeRepas,
        String description,
        Integer caloriesEstimees,
        LocalTime heurePrevue
) {
}
