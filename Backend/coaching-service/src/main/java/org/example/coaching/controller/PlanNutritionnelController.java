package org.example.coaching.controller;

import lombok.RequiredArgsConstructor;
import org.example.coaching.dto.PlanNutritionnelResponse;
import org.example.coaching.service.PlanNutritionnelService;
import org.springframework.http.HttpHeaders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Plans nutritionnels du patient d'un programme, lus dans Nutrition Service.
 * 200 liste (eventuellement vide), 404 programme inexistant, 401/403 refus de Nutrition,
 * 503 Nutrition indisponible. Les autres API de Coaching ne dependent pas de Nutrition.
 */
@RestController
@RequestMapping("/api/coaching/programmes")
@RequiredArgsConstructor
public class PlanNutritionnelController {

    private final PlanNutritionnelService planNutritionnelService;

    @GetMapping("/{id}/plans-nutritionnels")
    public List<PlanNutritionnelResponse> plansNutritionnels(
            @PathVariable Long id,
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String autorisation) {
        return planNutritionnelService.plansDuProgramme(id, autorisation);
    }
}
