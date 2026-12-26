
package com.santea.nutrition.controller;

import com.santea.nutrition.dto.PlanNutritionnelRequest;
import com.santea.nutrition.dto.PlanNutritionnelResponse;
import com.santea.nutrition.service.PlanNutritionnelService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/plans")
@RequiredArgsConstructor
public class PlanNutritionnelController {

    private final PlanNutritionnelService planService;

    // CREATE
    @PostMapping
    public ResponseEntity<PlanNutritionnelResponse> create(
            @Valid @RequestBody PlanNutritionnelRequest request) {

        PlanNutritionnelResponse response =
                planService.create(request);

        return ResponseEntity
                .created(URI.create("/api/plans/" + response.getId()))
                .body(response);
    }

    // READ ALL
    @GetMapping
    public List<PlanNutritionnelResponse> findAll() {

        return planService.findAll();
    }

    // READ BY ID
    @GetMapping("/{id}")
    public PlanNutritionnelResponse findById(
            @PathVariable Long id) {

        return planService.findById(id);
    }

    // UPDATE
    @PutMapping("/{id}")
    public PlanNutritionnelResponse update(
            @PathVariable Long id,
            @Valid @RequestBody PlanNutritionnelRequest request) {

        return planService.update(id, request);
    }

    // DELETE
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(
            @PathVariable Long id) {

        planService.delete(id);

        return ResponseEntity.noContent().build();
    }

    // Recherche par patient
    @GetMapping("/patient/{patientId}")
    public List<PlanNutritionnelResponse> findByPatient(
            @PathVariable Long patientId) {

        return planService.findByPatient(patientId);
    }

    // Recherche par nutritionniste
    @GetMapping("/nutritionniste/{nutritionistId}")
    public List<PlanNutritionnelResponse> findByNutritionist(
            @PathVariable Long nutritionistId) {

        return planService.findByNutritionist(nutritionistId);
    }

    // Recherche par periode
    @GetMapping("/periode")
    public List<PlanNutritionnelResponse> findByPeriode(
            @RequestParam
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate debut,

            @RequestParam
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate fin) {

        return planService.findByPeriode(debut, fin);
    }
}
