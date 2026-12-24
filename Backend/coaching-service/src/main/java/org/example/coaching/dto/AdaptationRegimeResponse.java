package org.example.coaching.dto;

import org.example.coaching.entity.AdaptationRegime;
import org.example.coaching.entity.CategorieRegime;
import org.example.coaching.entity.IntensiteSeance;

import java.time.LocalDateTime;

/** Adaptation du programme au regime (GET /api/coaching/programmes/{id}/adaptation-regime). */
public record AdaptationRegimeResponse(
        Long programmeId,
        Long planNutritionnelId,
        String titrePlan,
        String objectifNutritionnel,
        CategorieRegime categorie,
        Integer caloriesJournalieres,
        IntensiteSeance intensiteConseillee,
        Integer seancesParSemaine,
        String recommandation,
        LocalDateTime dateAdaptation,
        String origine,
        boolean emailEnvoye
) {
    public static AdaptationRegimeResponse de(AdaptationRegime a) {
        return new AdaptationRegimeResponse(a.getProgramme().getId(), a.getPlanNutritionnelId(), a.getTitrePlan(),
                a.getObjectifNutritionnel(), a.getCategorie(), a.getCaloriesJournalieres(), a.getIntensiteConseillee(),
                a.getSeancesParSemaine(), a.getRecommandation(), a.getDateAdaptation(), a.getOrigine(),
                a.isEmailEnvoye());
    }
}
