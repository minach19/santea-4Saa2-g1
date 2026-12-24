package com.santea.servicesantequotidienne.healix;

import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@Component
public class HealixApiClient {
    private final RestClient restClient;

    public HealixApiClient(RestClient restClient) {
        this.restClient = restClient;
    }

    public HealixSymptomsResponse getSymptoms() {
        try {
            HealixSymptomsResponse response = restClient.get()
                    .uri("/api/symptoms/list")
                    .retrieve()
                    .body(HealixSymptomsResponse.class);
            if (response == null || response.symptoms() == null || response.symptoms().isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                        "HEALIX a renvoyé une liste de symptômes invalide.");
            }
            return response;
        } catch (RestClientResponseException exception) {
            throw upstreamError(exception);
        } catch (RestClientException exception) {
            throw unavailable(exception);
        }
    }

    public JsonNode predict(List<String> symptoms) {
        try {
            JsonNode response = restClient.post()
                    .uri("/api/predict-symptoms")
                    .body(Map.of("symptoms", symptoms))
                    .retrieve()
                    .body(JsonNode.class);
            if (response == null || !response.isObject()) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                        "HEALIX a renvoyé une réponse de prédiction invalide.");
            }
            String status = response.path("status").asText();
            if ("error".equalsIgnoreCase(status)) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                        "HEALIX n'a pas pu produire de prédiction pour ces symptômes.");
            }
            return response;
        } catch (RestClientResponseException exception) {
            throw upstreamError(exception);
        } catch (RestClientException exception) {
            throw unavailable(exception);
        }
    }

    public JsonNode health() {
        try {
            JsonNode response = restClient.get()
                    .uri("/health")
                    .retrieve()
                    .body(JsonNode.class);
            if (response == null || !response.isObject()) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                        "HEALIX a renvoyé un état de santé invalide.");
            }
            return response;
        } catch (RestClientResponseException exception) {
            throw upstreamError(exception);
        } catch (RestClientException exception) {
            throw unavailable(exception);
        }
    }

    private ResponseStatusException upstreamError(RestClientResponseException exception) {
        int status = exception.getStatusCode().value();
        if (status == 429 || status >= 500) {
            return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "HEALIX est temporairement indisponible. Réessayez dans quelques instants.");
        }
        if (status == 400 || status == 422) {
            return new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "HEALIX n'a pas accepté les symptômes sélectionnés.");
        }
        return new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                "HEALIX a répondu avec une erreur (HTTP " + status + ").");
    }

    private ResponseStatusException unavailable(RestClientException exception) {
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "HEALIX ne répond pas actuellement. Vérifiez la connexion puis réessayez.", exception);
    }
}
