package com.santea.servicesantequotidienne.controller;

import com.santea.servicesantequotidienne.dto.SymptomeQuotidienRequest;
import com.santea.servicesantequotidienne.entity.SymptomeQuotidien;
import com.santea.servicesantequotidienne.service.SymptomeQuotidienService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/symptomes-quotidiens")
@CrossOrigin(origins = "*")
public class SymptomeQuotidienController {

    private final SymptomeQuotidienService service;
    public SymptomeQuotidienController(SymptomeQuotidienService service) {
        this.service = service;
    }
    @PostMapping
    public ResponseEntity<SymptomeQuotidien> ajouter(@RequestBody SymptomeQuotidienRequest request) {
        return ResponseEntity.ok(service.ajouterSymptomeALaJournee(request));
    }
    @PutMapping("/{id}")
    public ResponseEntity<SymptomeQuotidien> modifier(@PathVariable Long id, @RequestBody SymptomeQuotidienRequest request) {
        return ResponseEntity.ok(service.modifierSymptomeQuotidien(id, request));
    }
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> supprimer(@PathVariable Long id) {
        service.supprimerSymptomeQuotidien(id);
        return ResponseEntity.noContent().build();
    }
}