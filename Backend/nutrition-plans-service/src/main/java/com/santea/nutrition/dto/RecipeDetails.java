package com.santea.nutrition.dto;

import java.util.List;

public record RecipeDetails(
        Long id,
        String title,
        String image,
        Integer readyInMinutes,
        Integer servings,
        RecipeNutritionFacts nutrition,
        String summary,
        String instructions,
        List<RecipeIngredient> ingredients) {
}