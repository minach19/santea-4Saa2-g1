package org.example.coaching.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.example.coaching.dto.SeanceRequest;
import org.example.coaching.dto.SeanceResponse;
import org.example.coaching.dto.SeanceStatutRequest;
import org.example.coaching.service.SeanceService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;
import java.util.List;

/**
 * API REST des seances.
 * Creation sous un programme : POST /api/coaching/programmes/{id}/seances
 * Le reste directement sur /api/coaching/seances.
 * 201 creation, 200 lecture/modification, 204 suppression,
 * 400 donnees invalides, 404 seance ou programme inexistant (voir GlobalExceptionHandler).
 */
@RestController
@RequestMapping("/api/coaching")
@RequiredArgsConstructor
public class SeanceController {

    private final SeanceService seanceService;

    @PostMapping("/programmes/{id}/seances")
    public ResponseEntity<SeanceResponse> creer(@PathVariable("id") Long programmeId,
                                                @Valid @RequestBody SeanceRequest request) {
        SeanceResponse creee = seanceService.creer(programmeId, request);
        URI location = ServletUriComponentsBuilder.fromCurrentContextPath()
                .path("/api/coaching/seances/{id}")
                .buildAndExpand(creee.id())
                .toUri();
        return ResponseEntity.created(location).body(creee);
    }

    @GetMapping("/seances")
    public List<SeanceResponse> listerToutes() {
        return seanceService.listerToutes();
    }

    @GetMapping("/seances/{id}")
    public SeanceResponse trouverParId(@PathVariable Long id) {
        return seanceService.trouverParId(id);
    }

    @PutMapping("/seances/{id}")
    public SeanceResponse modifier(@PathVariable Long id, @Valid @RequestBody SeanceRequest request) {
        return seanceService.modifier(id, request);
    }

    /** Change uniquement le statut : {"statut":"REALISEE"} */
    @PatchMapping("/seances/{id}/statut")
    public SeanceResponse modifierStatut(@PathVariable Long id, @Valid @RequestBody SeanceStatutRequest request) {
        return seanceService.modifierStatut(id, request);
    }

    @DeleteMapping("/seances/{id}")
    public ResponseEntity<Void> supprimer(@PathVariable Long id) {
        seanceService.supprimer(id);
        return ResponseEntity.noContent().build();
    }
}
