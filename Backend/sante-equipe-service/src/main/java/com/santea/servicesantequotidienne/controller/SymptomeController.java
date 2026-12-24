package com.santea.servicesantequotidienne.controller;

import com.santea.servicesantequotidienne.dto.SymptomeRequest;
import com.santea.servicesantequotidienne.entity.SymptomeList;
import com.santea.servicesantequotidienne.service.SymptomeService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/symptomes")
@CrossOrigin(origins = "*")
public class SymptomeController {
    private final SymptomeService service;
    public SymptomeController(SymptomeService service) {
        this.service = service;
    }
    @PostMapping
    public ResponseEntity<SymptomeList> ajouter(@RequestBody SymptomeRequest request) {
        return ResponseEntity.ok(service.ajouterSymptome(request));
    }
    @GetMapping
    public ResponseEntity<List<SymptomeList>> listerTout() {
        return ResponseEntity.ok(service.getAllSymptomes());
    }
    @GetMapping("/recherche")
    public ResponseEntity<List<SymptomeList>> rechercher(@RequestParam String nom) {
        return ResponseEntity.ok(service.rechercherParNom(nom));
    }
    @PutMapping("/{id}")
    public ResponseEntity<SymptomeList> modifier(@PathVariable Long id, @RequestBody SymptomeRequest request) {
        return ResponseEntity.ok(service.modifierSymptome(id, request));
    }
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> supprimer(@PathVariable Long id) {
        service.supprimerSymptome(id);
        return ResponseEntity.noContent().build();
    }
}