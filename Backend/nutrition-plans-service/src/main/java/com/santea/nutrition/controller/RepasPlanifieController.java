
package com.santea.nutrition.controller;

import com.santea.nutrition.dto.RepasPlanifieRequest;
import com.santea.nutrition.dto.RepasPlanifieResponse;
import com.santea.nutrition.securite.Acces;
import com.santea.nutrition.service.RepasPlanifieService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/api/repas")
@RequiredArgsConstructor
public class RepasPlanifieController {

    private final RepasPlanifieService repasService;

    private final Acces acces;

    // CREATE
    @PostMapping("/plan/{planId}")
    public ResponseEntity<RepasPlanifieResponse> create(
            @PathVariable Long planId,
            @Valid @RequestBody RepasPlanifieRequest request) {

        acces.modifierPlan(planId);

        RepasPlanifieResponse response =
                repasService.create(planId, request);

        return ResponseEntity
                .created(URI.create("/api/repas/" + response.getId()))
                .body(response);
    }

    // READ ALL
    @GetMapping
    public List<RepasPlanifieResponse> findAll() {

        return repasService.findAll();
    }

    // READ BY ID
    @GetMapping("/{id}")
    public RepasPlanifieResponse findById(
            @PathVariable Long id) {

        acces.lireRepas(id);

        return repasService.findById(id);
    }

    // Afficher les repas d'un plan
    @GetMapping("/plan/{planId}")
    public List<RepasPlanifieResponse> findByPlan(
            @PathVariable Long planId) {

        acces.lirePlan(planId);

        return repasService.findByPlan(planId);
    }

    // UPDATE
    @PutMapping("/{id}")
    public RepasPlanifieResponse update(
            @PathVariable Long id,
            @Valid @RequestBody RepasPlanifieRequest request) {

        acces.modifierRepas(id);

        return repasService.update(id, request);
    }

    // DELETE
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(
            @PathVariable Long id) {

        acces.modifierRepas(id);

        repasService.delete(id);

        return ResponseEntity.noContent().build();
    }
}
