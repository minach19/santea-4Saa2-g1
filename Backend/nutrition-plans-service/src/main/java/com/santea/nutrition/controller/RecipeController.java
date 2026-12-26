package com.santea.nutrition.controller;

import com.santea.nutrition.dto.RecipeDetails;
import com.santea.nutrition.dto.RecipeSearchResult;
import com.santea.nutrition.service.SpoonacularRecipeService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/recipes")
public class RecipeController {

    private final SpoonacularRecipeService recipeService;

    public RecipeController(SpoonacularRecipeService recipeService) {
        this.recipeService = recipeService;
    }

    @GetMapping("/search")
    public List<RecipeSearchResult> search(@RequestParam String query) {
        return recipeService.search(query);
    }

    @GetMapping("/{id}")
    public RecipeDetails details(@PathVariable Long id) {
        return recipeService.getDetails(id);
    }
}
