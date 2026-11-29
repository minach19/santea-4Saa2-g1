package com.santea.servicesantequotidienne.controller;

import com.santea.servicesantequotidienne.dto.JourneeSanteRequest;
import com.santea.servicesantequotidienne.entity.JourneeSante;
import com.santea.servicesantequotidienne.service.JourneeSanteService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/journees")
@CrossOrigin(origins = "*")
public class JourneeSanteController {

    private final JourneeSanteService service;

    public JourneeSanteController(JourneeSanteService service) {
        this.service = service;
    }
    @PostMapping
    public ResponseEntity<JourneeSante> ajouter(@RequestBody JourneeSanteRequest request) {
        return ResponseEntity.ok(service.ajouterJournee(request));
    }
    @GetMapping("/user/{userId}")
    public ResponseEntity<List<JourneeSante>> getHistorique(@PathVariable Long userId) {
        return ResponseEntity.ok(service.getJourneesByUser(userId));
    }
    @GetMapping("/user/{userId}/recherche")
    public ResponseEntity<List<JourneeSante>> rechercher(
            @PathVariable Long userId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate start,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate end) {
        return ResponseEntity.ok(service.rechercherParDate(userId, start, end));
    }
    @PutMapping("/{id}")
    public ResponseEntity<JourneeSante> modifier(@PathVariable Long id, @RequestBody JourneeSanteRequest request) {
        return ResponseEntity.ok(service.modifierJournee(id, request));
    }
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> supprimer(@PathVariable Long id) {
        service.supprimerJournee(id);
        return ResponseEntity.noContent().build();
    }
}