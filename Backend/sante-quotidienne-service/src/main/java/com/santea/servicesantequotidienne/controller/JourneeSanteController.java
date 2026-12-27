package com.santea.servicesantequotidienne.controller;

import com.santea.servicesantequotidienne.securite.Acces;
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
    private final Acces acces;

    public JourneeSanteController(JourneeSanteService service, Acces acces) {
        this.service = service;
        this.acces = acces;
    }
    @PostMapping
    public ResponseEntity<JourneeSante> ajouter(@RequestBody JourneeSanteRequest request) {
        acces.soi(request.getUserId());
        return ResponseEntity.ok(service.ajouterJournee(request));
    }
    @GetMapping("/user/{userId}")
    public ResponseEntity<List<JourneeSante>> getHistorique(@PathVariable Long userId) {
        acces.lire(userId);
        return ResponseEntity.ok(service.getJourneesByUser(userId));
    }
    @GetMapping("/user/{userId}/recherche")
    public ResponseEntity<List<JourneeSante>> rechercher(
            @PathVariable Long userId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate start,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate end) {
        acces.lire(userId);
        return ResponseEntity.ok(service.rechercherParDate(userId, start, end));
    }
    @PutMapping("/{id}")
    public ResponseEntity<JourneeSante> modifier(@PathVariable Long id, @RequestBody JourneeSanteRequest request) {
        acces.saJournee(id);
        acces.soi(request.getUserId());
        return ResponseEntity.ok(service.modifierJournee(id, request));
    }
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> supprimer(@PathVariable Long id) {
        acces.saJournee(id);
        service.supprimerJournee(id);
        return ResponseEntity.noContent().build();
    }
}