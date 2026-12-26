package com.santea.nutrition.dto;

public record RecipeIngredient(
        String name,
        String original,
        Double amount,
        String unit) {
}