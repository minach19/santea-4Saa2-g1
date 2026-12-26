package org.example.coaching.controller;

import lombok.RequiredArgsConstructor;
import org.example.coaching.dto.AdaptationRegimeResponse;
import org.example.coaching.service.AdaptationRegimeService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Adaptation du programme au regime alimentaire (calculee a partir du plan lu dans Nutrition).
 * 200 avec l'adaptation, 204 si le patient n'a pas encore de plan pris en compte, 404 programme inconnu.
 */
@RestController
@RequestMapping("/api/coaching/programmes")
@RequiredArgsConstructor
public class AdaptationRegimeController {

    private final AdaptationRegimeService adaptationRegimeService;

    @GetMapping("/{id}/adaptation-regime")
    public ResponseEntity<AdaptationRegimeResponse> adaptation(@PathVariable Long id) {
        return adaptationRegimeService.pourProgramme(id)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }
}
