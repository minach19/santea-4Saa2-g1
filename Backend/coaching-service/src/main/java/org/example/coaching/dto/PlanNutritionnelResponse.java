package org.example.coaching.dto;

import java.time.LocalDate;
import java.util.List;

/**
 * Plan nutritionnel tel que renvoye par Nutrition Service (aucune entite, rien n'est enregistre ici).
 * @param statut texte (BROUILLON, ACTIF, TERMINE, ANNULE) : un nouveau statut de Nutrition reste lisible
 */
public record PlanNutritionnelResponse(
        Long id,
        Long patientId,
        Long nutritionistId,
        String titre,
        String description,
        LocalDate dateDebut,
        LocalDate dateFin,
        String objectifNutritionnel,
        String statut,
        List<RepasPlanifieResponse> repas
) {
}
