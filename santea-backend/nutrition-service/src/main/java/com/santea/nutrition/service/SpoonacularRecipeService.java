package com.santea.nutrition.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.santea.nutrition.dto.RecipeDtos.NutritionFacts;
import com.santea.nutrition.dto.RecipeDtos.RecipeDetails;
import com.santea.nutrition.dto.RecipeDtos.RecipeSearchResult;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;

@Service
public class SpoonacularRecipeService {

    private static final String API_BASE_URL = "https://api.spoonacular.com";

    private final String apiKey;
    private final RestClient restClient = RestClient.create();

    public SpoonacularRecipeService(
            @Value("${spoonacular.api-key:}") String apiKey) {
        this.apiKey = apiKey;
    }

    public List<RecipeSearchResult> searchRecipes(String query) {
        if (query == null || query.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A recipe search query is required."
            );
        }

        requireApiKey();
        JsonNode response = get("/recipes/complexSearch", builder -> builder
                .queryParam("query", query.trim())
                .queryParam("addRecipeNutrition", true)
                .queryParam("number", 10));

        JsonNode results = response.path("results");
        if (!results.isArray()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "The recipe provider returned an invalid search response."
            );
        }

        List<RecipeSearchResult> recipes = new ArrayList<>();
        results.forEach(recipe -> recipes.add(new RecipeSearchResult(
                longValue(recipe, "id"),
                textValue(recipe, "title"),
                textValue(recipe, "image"),
                nutritionFacts(recipe)
        )));
        return recipes;
    }

    public RecipeDetails getRecipeDetails(long id) {
        if (id < 1) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A valid recipe ID is required."
            );
        }

        requireApiKey();
        JsonNode recipe = get(
                "/recipes/" + id + "/information",
                builder -> builder.queryParam("includeNutrition", true)
        );

        return new RecipeDetails(
                longValue(recipe, "id"),
                textValue(recipe, "title"),
                textValue(recipe, "image"),
                integerValue(recipe, "readyInMinutes"),
                integerValue(recipe, "servings"),
                textValue(recipe, "sourceUrl"),
                textValue(recipe, "summary"),
                textValue(recipe, "instructions"),
                nutritionFacts(recipe)
        );
    }

    private JsonNode get(
            String path,
            Consumer<UriComponentsBuilder> queryParameters) {
        UriComponentsBuilder uriBuilder = UriComponentsBuilder
                .fromUriString(API_BASE_URL)
                .path(path)
                .queryParam("apiKey", apiKey);
        queryParameters.accept(uriBuilder);

        try {
            JsonNode response = restClient.get()
                    .uri(uriBuilder.build().encode().toUri())
                    .retrieve()
                    .body(JsonNode.class);
            if (response == null) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "The recipe provider returned an empty response."
                );
            }
            return response;
        } catch (RestClientException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "The recipe provider could not complete the request.",
                    exception
            );
        }
    }

    private void requireApiKey() {
        if (apiKey == null || apiKey.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Recipe search is not configured on the server."
            );
        }
    }

    private static NutritionFacts nutritionFacts(JsonNode recipe) {
        JsonNode nutrients = recipe.path("nutrition").path("nutrients");
        return new NutritionFacts(
                nutrientAmount(nutrients, "Calories"),
                nutrientAmount(nutrients, "Protein"),
                nutrientAmount(nutrients, "Carbohydrates"),
                nutrientAmount(nutrients, "Fat")
        );
    }

    private static Double nutrientAmount(JsonNode nutrients, String nutrientName) {
        if (!nutrients.isArray()) {
            return null;
        }
        for (JsonNode nutrient : nutrients) {
            if (nutrientName.equalsIgnoreCase(
                    nutrient.path("name").asText())) {
                JsonNode amount = nutrient.path("amount");
                return amount.isNumber() ? amount.doubleValue() : null;
            }
        }
        return null;
    }

    private static Long longValue(JsonNode source, String field) {
        JsonNode value = source.path(field);
        return value.canConvertToLong() ? value.longValue() : null;
    }

    private static Integer integerValue(JsonNode source, String field) {
        JsonNode value = source.path(field);
        return value.canConvertToInt() ? value.intValue() : null;
    }

    private static String textValue(JsonNode source, String field) {
        JsonNode value = source.path(field);
        return value.isMissingNode() || value.isNull()
                ? null
                : value.asText();
    }
}
