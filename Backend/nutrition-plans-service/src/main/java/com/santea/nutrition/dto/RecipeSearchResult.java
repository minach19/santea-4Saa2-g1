package com.santea.nutrition.dto;

public record RecipeSearchResult(
        Long id,
        String title,
        String image,
        Integer readyInMinutes,
        Integer servings,
        RecipeNutritionFacts nutrition) {
}