package com.santea.nutrition.dto;

public final class RecipeDtos {

    private RecipeDtos() {
    }

    public record NutritionFacts(
            Double calories,
            Double proteinGrams,
            Double carbohydratesGrams,
            Double fatGrams) {
    }

    public record RecipeSearchResult(
            Long id,
            String title,
            String image,
            NutritionFacts nutrition) {
    }

    public record RecipeDetails(
            Long id,
            String title,
            String image,
            Integer readyInMinutes,
            Integer servings,
            String sourceUrl,
            String summary,
            String instructions,
            NutritionFacts nutrition) {
    }
}
