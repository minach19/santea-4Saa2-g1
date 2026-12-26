package com.santea.servicesantequotidienne.healix;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/healix")
public class HealixController {
    private final HealixPredictionService predictionService;
    private final HealixPatientIdentityService patientIdentityService;

    public HealixController(
            HealixPredictionService predictionService,
            HealixPatientIdentityService patientIdentityService) {
        this.predictionService = predictionService;
        this.patientIdentityService = patientIdentityService;
    }

    @GetMapping("/symptoms")
    public HealixSymptomsResponse symptoms() {
        return predictionService.symptoms();
    }

    @GetMapping("/health")
    public JsonNode health() {
        return predictionService.health();
    }

    @PostMapping("/predictions")
    public HealixPredictionHistoryResponse predict(
            @Valid @RequestBody HealixPredictionRequest request,
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(HttpHeaders.AUTHORIZATION) String authorization) {
        Long patientId = patientIdentityService.patientId(jwt, authorization);
        return predictionService.predict(patientId, request.symptoms());
    }

    @GetMapping("/predictions/history")
    public List<HealixPredictionHistoryResponse> history(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(HttpHeaders.AUTHORIZATION) String authorization) {
        Long patientId = patientIdentityService.patientId(jwt, authorization);
        return predictionService.history(patientId);
    }
}
