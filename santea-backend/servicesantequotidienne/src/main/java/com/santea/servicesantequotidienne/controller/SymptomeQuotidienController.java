
package com.santea.servicesantequotidienne.controller;

import com.santea.servicesantequotidienne.dto.SymptomeQuotidienRequest;
import com.santea.servicesantequotidienne.entity.SymptomeQuotidien;
import com.santea.servicesantequotidienne.service.SymptomeQuotidienService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/symptomes-quotidiens")
@CrossOrigin(origins = "*")
public class SymptomeQuotidienController {

    private final SymptomeQuotidienService service;

    public SymptomeQuotidienController(SymptomeQuotidienService service) {
        this.service = service;
    }

    // Ajouter un symptôme à une journée
    @PostMapping
    public ResponseEntity<SymptomeQuotidien> ajouter(
            @RequestBody SymptomeQuotidienRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.ajouterSymptomeALaJournee(request));
    }

    // Afficher les symptômes d'une journée
    @GetMapping("/journee/{journeeSanteId}")
    public ResponseEntity<List<SymptomeQuotidien>> afficherParJournee(
            @PathVariable Long journeeSanteId) {
        return ResponseEntity.ok(
                service.afficherSymptomesParJournee(journeeSanteId));
    }

    @GetMapping("/utilisateur/{userId}")
    public ResponseEntity<List<SymptomeQuotidien>> afficherParUtilisateur(
            @PathVariable Long userId) {
        return ResponseEntity.ok(
                service.afficherSymptomesParUtilisateur(userId));
    }

    // Afficher les symptômes d'un patient à une date précise
    @GetMapping("/utilisateur/{userId}/date/{date}")
    public ResponseEntity<List<SymptomeQuotidien>> afficherParUtilisateurEtDate(
            @PathVariable Long userId,
            @PathVariable LocalDate date) {
        return ResponseEntity.ok(
                service.afficherSymptomesParUtilisateurEtDate(userId, date));
    }

    // Modifier un symptôme quotidien
    @PutMapping("/{id}")
    public ResponseEntity<SymptomeQuotidien> modifier(
            @PathVariable Long id,
            @RequestBody SymptomeQuotidienRequest request) {
        return ResponseEntity.ok(
                service.modifierSymptomeQuotidien(id, request));
    }

    // Supprimer un symptôme quotidien
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> supprimer(@PathVariable Long id) {
        service.supprimerSymptomeQuotidien(id);
        return ResponseEntity.noContent().build();
    }
}
