package com.santea.nutrition.service;

import com.santea.nutrition.dto.RecipeDetails;
import com.santea.nutrition.dto.RecipeSearchResult;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;
import static org.hamcrest.Matchers.containsString;

class SpoonacularRecipeServiceTest {

    private MockRestServiceServer server;

    @AfterEach
    void verifyRequests() {
        if (server != null) {
            server.verify();
        }
    }

    @Test
    void searchMapsResultsAndKeepsApiKeyInBackendRequest() {
        RestClient.Builder builder = RestClient.builder();
        server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo(containsString("/recipes/complexSearch")))
                .andExpect(requestTo(containsString("apiKey=test-key")))
                .andRespond(withSuccess("""
                        {
                          "results": [{
                            "id": 123,
                            "title": "Tomato soup",
                            "image": "https://example.test/soup.jpg",
                            "readyInMinutes": 25,
                            "servings": 2,
                            "nutrition": {
                              "nutrients": [
                                {"name": "Calories", "amount": 210},
                                {"name": "Protein", "amount": 8.5},
                                {"name": "Carbohydrates", "amount": 29},
                                {"name": "Fat", "amount": 6}
                              ]
                            }
                          }]
                        }
                        """, MediaType.APPLICATION_JSON));

        SpoonacularRecipeService service =
                new SpoonacularRecipeService(builder, "test-key");

        RecipeSearchResult result = service.search("tomato soup").get(0);

        assertEquals(123L, result.id());
        assertEquals("Tomato soup", result.title());
        assertEquals(210.0, result.nutrition().calories());
        assertEquals(8.5, result.nutrition().proteinGrams());
    }

    @Test
    void detailsMapIngredientsAndPreparation() {
        RestClient.Builder builder = RestClient.builder();
        server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo(containsString("/recipes/123/information")))
                .andRespond(withSuccess("""
                        {
                          "id": 123,
                          "title": "Tomato soup",
                          "summary": "<p>A simple soup.</p>",
                          "instructions": "<ol><li>Cook the tomatoes.</li></ol>",
                          "extendedIngredients": [{
                            "name": "tomatoes",
                            "original": "2 fresh tomatoes",
                            "amount": 2,
                            "unit": ""
                          }]
                        }
                        """, MediaType.APPLICATION_JSON));

        SpoonacularRecipeService service =
                new SpoonacularRecipeService(builder, "test-key");

        RecipeDetails result = service.getDetails(123L);

        assertEquals("Tomato soup", result.title());
        assertEquals("<ol><li>Cook the tomatoes.</li></ol>", result.instructions());
        assertEquals("2 fresh tomatoes", result.ingredients().get(0).original());
    }

    @Test
    void searchRejectsMissingApiKeyAndShortQueries() {
        SpoonacularRecipeService missingKeyService =
                new SpoonacularRecipeService(RestClient.builder(), "");

        ResponseStatusException missingKey = assertThrows(
                ResponseStatusException.class,
                () -> missingKeyService.search("soup"));
        assertEquals(503, missingKey.getStatusCode().value());

        SpoonacularRecipeService configuredService =
                new SpoonacularRecipeService(RestClient.builder(), "test-key");
        ResponseStatusException shortQuery = assertThrows(
                ResponseStatusException.class,
                () -> configuredService.search(" "));
        assertEquals(400, shortQuery.getStatusCode().value());
    }
}
