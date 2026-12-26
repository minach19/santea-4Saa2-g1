package com.santea.nutrition.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.santea.nutrition.dto.RecipeDetails;
import com.santea.nutrition.dto.RecipeIngredient;
import com.santea.nutrition.dto.RecipeNutritionFacts;
import com.santea.nutrition.dto.RecipeSearchResult;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Service
public class SpoonacularRecipeService {

    private static final String API_BASE_URL = "https://api.spoonacular.com";
    private static final int SEARCH_RESULT_COUNT = 8;

    private final RestClient restClient;
    private final String apiKey;

    public SpoonacularRecipeService(
            RestClient.Builder restClientBuilder,
            @Value("${spoonacular.api-key:}") String apiKey) {
        this.restClient = restClientBuilder.build();
        this.apiKey = apiKey;
    }

    public List<RecipeSearchResult> search(String query) {
        String normalizedQuery = query == null ? "" : query.trim();
        if (normalizedQuery.length() < 2 || normalizedQuery.length() > 100) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "La recherche doit contenir entre 2 et 100 caractères.");
        }

        JsonNode response = getJson(
                UriComponentsBuilder.fromUriString(API_BASE_URL)
                        .path("/recipes/complexSearch")
                        .queryParam("query", normalizedQuery)
                        .queryParam("number", SEARCH_RESULT_COUNT)
                        .queryParam("addRecipeInformation", true)
                        .queryParam("addRecipeNutrition", true)
                        .queryParam("apiKey", requireApiKey())
                        .build()
                        .encode()
                        .toUri());

        JsonNode results = response.path("results");
        if (!results.isArray()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Spoonacular a renvoyé une réponse de recherche invalide.");
        }

        List<RecipeSearchResult> recipes = new ArrayList<>();
        for (JsonNode recipe : results) {
            recipes.add(toSearchResult(recipe));
        }
        return recipes;
    }

    public RecipeDetails getDetails(Long id) {
        if (id == null || id < 1) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "L’identifiant de la recette est invalide.");
        }

        JsonNode recipe = getJson(
                UriComponentsBuilder.fromUriString(API_BASE_URL)
                        .pathSegment("recipes", id.toString(), "information")
                        .queryParam("includeNutrition", true)
                        .queryParam("apiKey", requireApiKey())
                        .build()
                        .encode()
                        .toUri());

        return new RecipeDetails(
                nullableLong(recipe, "id"),
                text(recipe, "title"),
                text(recipe, "image"),
                nullableInteger(recipe, "readyInMinutes"),
                nullableInteger(recipe, "servings"),
                nutritionFacts(recipe.path("nutrition").path("nutrients")),
                text(recipe, "summary"),
                text(recipe, "instructions"),
                ingredients(recipe.path("extendedIngredients")));
    }

    private JsonNode getJson(URI uri) {
        try {
            JsonNode response = restClient.get()
                    .uri(uri)
                    .retrieve()
                    .body(JsonNode.class);
            if (response == null) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "Spoonacular a renvoyé une réponse vide.");
            }
            return response;
        } catch (RestClientResponseException exception) {
            int upstreamStatus = exception.getStatusCode().value();
            HttpStatus status = upstreamStatus == 429
                    ? HttpStatus.SERVICE_UNAVAILABLE
                    : HttpStatus.BAD_GATEWAY;
            String message = upstreamStatus == 429
                    ? "La limite de requêtes Spoonacular est atteinte. Réessayez plus tard."
                    : "La recherche Spoonacular a échoué (HTTP " + upstreamStatus + ").";
            throw new ResponseStatusException(status, message);
        } catch (RestClientException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Spoonacular est temporairement inaccessible.");
        }
    }

    private String requireApiKey() {
        if (apiKey == null || apiKey.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "La clé API Spoonacular n’est pas configurée côté serveur.");
        }
        return apiKey;
    }

    private RecipeSearchResult toSearchResult(JsonNode recipe) {
        return new RecipeSearchResult(
                nullableLong(recipe, "id"),
                text(recipe, "title"),
                text(recipe, "image"),
                nullableInteger(recipe, "readyInMinutes"),
                nullableInteger(recipe, "servings"),
                nutritionFacts(recipe.path("nutrition").path("nutrients")));
    }

    private RecipeNutritionFacts nutritionFacts(JsonNode nutrients) {
        Double calories = null;
        Double protein = null;
        Double carbohydrates = null;
        Double fat = null;

        if (nutrients.isArray()) {
            for (JsonNode nutrient : nutrients) {
                String name = text(nutrient, "name");
                Double amount = nullableDouble(nutrient, "amount");
                if (name == null || amount == null) {
                    continue;
                }

                switch (name.toLowerCase(Locale.ROOT)) {
                    case "calories" -> calories = amount;
                    case "protein" -> protein = amount;
                    case "carbohydrates" -> carbohydrates = amount;
                    case "fat" -> fat = amount;
                    default -> {
                    }
                }
            }
        }

        return new RecipeNutritionFacts(calories, protein, carbohydrates, fat);
    }

    private List<RecipeIngredient> ingredients(JsonNode ingredients) {
        List<RecipeIngredient> result = new ArrayList<>();
        if (!ingredients.isArray()) {
            return result;
        }

        for (JsonNode ingredient : ingredients) {
            result.add(new RecipeIngredient(
                    text(ingredient, "name"),
                    text(ingredient, "original"),
                    nullableDouble(ingredient, "amount"),
                    text(ingredient, "unit")));
        }
        return result;
    }

    private String text(JsonNode node, String field) {
        JsonNode value = node.get(field);
        return value == null || value.isNull() ? null : value.asText();
    }

    private Long nullableLong(JsonNode node, String field) {
        JsonNode value = node.get(field);
        return value == null || !value.canConvertToLong() ? null : value.longValue();
    }

    private Integer nullableInteger(JsonNode node, String field) {
        JsonNode value = node.get(field);
        return value == null || !value.canConvertToInt() ? null : value.intValue();
    }

    private Double nullableDouble(JsonNode node, String field) {
        JsonNode value = node.get(field);
        return value == null || !value.isNumber() ? null : value.doubleValue();
    }
}