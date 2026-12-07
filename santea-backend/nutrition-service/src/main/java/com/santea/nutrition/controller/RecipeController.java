package com.santea.nutrition.controller;

import com.santea.nutrition.dto.RecipeDtos.RecipeDetails;
import com.santea.nutrition.dto.RecipeDtos.RecipeSearchResult;
import com.santea.nutrition.service.SpoonacularRecipeService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/recipes")
@RequiredArgsConstructor
public class RecipeController {

    private final SpoonacularRecipeService recipeService;

    @GetMapping("/search")
    public List<RecipeSearchResult> search(
            @RequestParam String query) {
        return recipeService.searchRecipes(query);
    }

    @GetMapping("/{id}")
    public RecipeDetails details(@PathVariable long id) {
        return recipeService.getRecipeDetails(id);
    }
}
