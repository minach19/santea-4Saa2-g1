package org.example.coaching.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.example.coaching.dto.ProgrammeDetailResponse;
import org.example.coaching.dto.ProgrammeRequest;
import org.example.coaching.dto.ProgrammeResponse;
import org.example.coaching.service.ProgrammeService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;
import java.util.List;

/**
 * API REST des programmes de coaching.
 * 201 creation, 200 lecture/modification, 204 suppression,
 * 400 donnees invalides, 404 programme inexistant (voir GlobalExceptionHandler).
 */
@RestController
@RequestMapping("/api/coaching/programmes")
@RequiredArgsConstructor
public class ProgrammeController {

    private final ProgrammeService programmeService;

    @PostMapping
    public ResponseEntity<ProgrammeResponse> creer(@Valid @RequestBody ProgrammeRequest request) {
        ProgrammeResponse cree = programmeService.creer(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(cree.id())
                .toUri();
        return ResponseEntity.created(location).body(cree);
    }

    /** Tous les programmes, ou ceux d'un patient : GET /api/coaching/programmes?patientId=9001 */
    @GetMapping
    public List<ProgrammeResponse> lister(@RequestParam(required = false) Long patientId) {
        return programmeService.lister(patientId);
    }

    @GetMapping("/{id}")
    public ProgrammeResponse trouverParId(@PathVariable Long id) {
        return programmeService.trouverParId(id);
    }

    /** Programme avec toutes ses seances. */
    @GetMapping("/{id}/details")
    public ProgrammeDetailResponse details(@PathVariable Long id) {
        return programmeService.details(id);
    }

    @PutMapping("/{id}")
    public ProgrammeResponse modifier(@PathVariable Long id, @Valid @RequestBody ProgrammeRequest request) {
        return programmeService.modifier(id, request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> supprimer(@PathVariable Long id) {
        programmeService.supprimer(id);
        return ResponseEntity.noContent().build();
    }
}
