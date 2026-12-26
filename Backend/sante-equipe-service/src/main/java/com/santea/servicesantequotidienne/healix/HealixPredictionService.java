package com.santea.servicesantequotidienne.healix;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashSet;
import java.util.List;

@Service
public class HealixPredictionService {
    private final HealixApiClient apiClient;
    private final HealixPredictionHistoryRepository historyRepository;
    private final ObjectMapper objectMapper;

    public HealixPredictionService(
            HealixApiClient apiClient,
            HealixPredictionHistoryRepository historyRepository,
            ObjectMapper objectMapper) {
        this.apiClient = apiClient;
        this.historyRepository = historyRepository;
        this.objectMapper = objectMapper;
    }

    public HealixSymptomsResponse symptoms() {
        return apiClient.getSymptoms();
    }

    public JsonNode health() {
        return apiClient.health();
    }

    @Transactional
    public HealixPredictionHistoryResponse predict(Long patientId, List<String> requestedSymptoms) {
        List<String> symptoms = validateSymptoms(requestedSymptoms);

        // Persist only the actual response returned by HEALIX. An upstream failure leaves no history row.
        JsonNode result = apiClient.predict(symptoms);
        try {
            HealixPredictionHistory saved = historyRepository.save(new HealixPredictionHistory(
                    patientId,
                    objectMapper.writeValueAsString(symptoms),
                    objectMapper.writeValueAsString(result)));
            return toResponse(saved);
        } catch (JsonProcessingException exception) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                    "Impossible d'enregistrer la réponse HEALIX.", exception);
        }
    }

    @Transactional(readOnly = true)
    public List<HealixPredictionHistoryResponse> history(Long patientId) {
        return historyRepository.findTop50ByPatientIdOrderByCreatedAtDesc(patientId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    private List<String> validateSymptoms(List<String> requestedSymptoms) {
        if (requestedSymptoms == null || requestedSymptoms.isEmpty() || requestedSymptoms.size() > 131) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Sélectionnez entre 1 et 131 symptômes.");
        }
        List<String> symptoms = requestedSymptoms.stream()
                .map(symptom -> symptom == null ? "" : symptom.trim())
                .toList();
        if (symptoms.stream().anyMatch(String::isBlank)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "La liste contient un symptôme vide.");
        }
        if (new HashSet<>(symptoms).size() != symptoms.size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Un symptôme ne peut être sélectionné qu'une fois.");
        }
        return symptoms;
    }

    private HealixPredictionHistoryResponse toResponse(HealixPredictionHistory history) {
        try {
            return new HealixPredictionHistoryResponse(
                    history.getId(),
                    objectMapper.readValue(history.getSelectedSymptomsJson(),
                            objectMapper.getTypeFactory().constructCollectionType(List.class, String.class)),
                    objectMapper.readTree(history.getResponseJson()),
                    history.getCreatedAt());
        } catch (JsonProcessingException exception) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                    "Une entrée de l'historique HEALIX est illisible.", exception);
        }
    }
}
