
package com.santea.appointment.controller;

import com.santea.appointment.model.RendezVous;
import com.santea.appointment.securite.Acces;
import com.santea.appointment.service.RendezVousService;
import com.santea.appointment.dto.RendezVousRequest;

import jakarta.validation.Valid;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import org.springframework.web.bind.annotation.CrossOrigin;


import com.santea.appointment.dto.RendezVousDetailsResponse;

import com.santea.appointment.enums.StatusRendezVous;

@RestController
@CrossOrigin(origins = "http://localhost:4200")
@RequestMapping("/api/rendezvous")
public class RendezVousController {

    private final RendezVousService rendezVousService;
    private final Acces acces;

    public RendezVousController(RendezVousService rendezVousService, Acces acces) {
        this.rendezVousService = rendezVousService;
        this.acces = acces;
    }

    // Afficher tous les rendez-vous
    @GetMapping
    public List<RendezVous> afficherTous() {
        return rendezVousService.afficherTous();
    }

    // Numeros des patients du medecin connecte (lu aussi par les services analyses et sante quotidienne)
    @GetMapping("/mes-patients")
    public java.util.Set<String> mesPatients() {
        return acces.mesPatients();
    }

    // Rechercher un rendez-vous par son ID
    @GetMapping("/{id}")
    public ResponseEntity<RendezVous> rechercherParId(
            @PathVariable String id) {

        acces.lire(id);
        return rendezVousService.trouverParId(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    // Ajouter un rendez-vous
    @PostMapping
    public ResponseEntity<RendezVous> ajouter(
            @Valid @RequestBody RendezVousRequest request) {

        acces.ecrirePour(request);
        RendezVous nouveauRendezVous =
                rendezVousService.creerRendezVous(request);

        return ResponseEntity.ok(nouveauRendezVous);
    }

    // Supprimer un rendez-vous
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> supprimer(@PathVariable String id) {

        acces.gerer(id);
        rendezVousService.supprimer(id);

        return ResponseEntity.noContent().build();
    }
    // Modifier une consultation
    // Modifier un rendez-vous
    @PutMapping("/{id}")
    public ResponseEntity<RendezVous> modifier(
            @PathVariable String id,
            @Valid @RequestBody RendezVousRequest request) {

        acces.gerer(id);
        acces.ecrirePour(request);
        RendezVous rendezVous =
                rendezVousService.modifierRendezVous(id, request);

        return ResponseEntity.ok(rendezVous);
    }

    // Annuler un rendez-vous
    @PatchMapping("/{id}/annuler")
    public ResponseEntity<RendezVous> annuler(
            @PathVariable String id) {

        acces.gerer(id);
        RendezVous rendezVous =
                rendezVousService.annulerRendezVous(id);

        return ResponseEntity.ok(rendezVous);
    }
    // Confirmer un rendez-vous
    @PatchMapping("/{id}/confirmer")
    public ResponseEntity<RendezVous> confirmer(
            @PathVariable String id) {

        acces.gerer(id);
        RendezVous rendezVous =
                rendezVousService.confirmerRendezVous(id);

        return ResponseEntity.ok(rendezVous);
    }
    // Rechercher les rendez-vous d'un patient
    @GetMapping("/patient/{patientId}")
    public List<RendezVous> rechercherParPatient(
            @PathVariable String patientId) {

        acces.lirePatient(patientId);
        return rendezVousService.trouverParPatient(patientId);
    }
    // Rechercher les rendez-vous d'un médecin
    @GetMapping("/medecin/{doctorId}")
    public List<RendezVous> rechercherParMedecin(
            @PathVariable String doctorId) {

        return acces.agenda(doctorId, rendezVousService.trouverParMedecin(doctorId));
    }
    // Rechercher les rendez-vous par statut
    @GetMapping("/statut/{status}")
    public List<RendezVous> rechercherParStatut(
            @PathVariable StatusRendezVous status) {

        return rendezVousService.trouverParStatut(status);
    }
    // Récupérer un rendez-vous avec les détails de sa consultation
    @GetMapping("/{id}/details")
    public ResponseEntity<RendezVousDetailsResponse> afficherDetails(
            @PathVariable String id) {

        acces.lire(id);
        RendezVousDetailsResponse details =
                rendezVousService.trouverDetails(id);

        return ResponseEntity.ok(details);
    }
}

