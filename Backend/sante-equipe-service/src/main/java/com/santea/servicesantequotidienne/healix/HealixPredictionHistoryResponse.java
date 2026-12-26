package com.santea.servicesantequotidienne.healix;

import com.fasterxml.jackson.databind.JsonNode;

import java.time.LocalDateTime;
import java.util.List;

public record HealixPredictionHistoryResponse(
        Long id,
        List<String> symptoms,
        JsonNode result,
        LocalDateTime createdAt) {
}
