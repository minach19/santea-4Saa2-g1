
package com.santea.appointment.controller;

import com.santea.appointment.dto.RendezVousDetailsResponse;
import com.santea.appointment.dto.RendezVousRequest;
import com.santea.appointment.enums.StatusRendezVous;
import com.santea.appointment.model.RendezVous;
import com.santea.appointment.securite.Acces;
import com.santea.appointment.service.RendezVousService;

import jakarta.validation.Valid;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/rendezvous")
public class RendezVousController {

    private final RendezVousService rendezVousService;
    private final Acces acces;

    public RendezVousController(RendezVousService rendezVousService, Acces acces) {
        this.rendezVousService = rendezVousService;
        this.acces = acces;
    }

    @GetMapping
    public List<RendezVous> afficherTous() {
        return rendezVousService.afficherTous();
    }

    @GetMapping("/{id}")
    public ResponseEntity<RendezVous> rechercherParId(
            @PathVariable String id) {

        acces.lire(id);
        return rendezVousService.trouverParId(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<RendezVous> ajouter(
            @Valid @RequestBody RendezVousRequest request) {

        acces.ecrirePour(request);
        RendezVous nouveauRendezVous =
                rendezVousService.creerRendezVous(request);

        return ResponseEntity.ok(nouveauRendezVous);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> supprimer(@PathVariable String id) {

        acces.gerer(id);
        rendezVousService.supprimer(id);

        return ResponseEntity.noContent().build();
    }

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

    @PatchMapping("/{id}/annuler")
    public ResponseEntity<RendezVous> annuler(
            @PathVariable String id) {

        acces.gerer(id);
        RendezVous rendezVous =
                rendezVousService.annulerRendezVous(id);

        return ResponseEntity.ok(rendezVous);
    }

    @PatchMapping("/{id}/confirmer")
    public ResponseEntity<RendezVous> confirmer(
            @PathVariable String id) {

        acces.gerer(id);
        RendezVous rendezVous =
                rendezVousService.confirmerRendezVous(id);

        return ResponseEntity.ok(rendezVous);
    }

    @GetMapping("/patient/{patientId}")
    public List<RendezVous> rechercherParPatient(
            @PathVariable String patientId) {

        acces.lirePatient(patientId);
        return rendezVousService.trouverParPatient(patientId);
    }

    @GetMapping("/medecin/{doctorId}")
    public List<RendezVous> rechercherParMedecin(
            @PathVariable String doctorId) {

        return acces.agenda(doctorId, rendezVousService.trouverParMedecin(doctorId));
    }

    @GetMapping("/nutritionniste/{nutritionistId}")
    public List<RendezVous> rechercherParNutritionniste(
            @PathVariable String nutritionistId) {

        return acces.agenda(nutritionistId, rendezVousService.trouverParNutritionniste(nutritionistId));
    }

    @GetMapping("/statut/{status}")
    public List<RendezVous> rechercherParStatut(
            @PathVariable StatusRendezVous status) {

        return rendezVousService.trouverParStatut(status);
    }

    @GetMapping("/{id}/details")
    public ResponseEntity<RendezVousDetailsResponse> afficherDetails(
            @PathVariable String id) {

        acces.lire(id);
        RendezVousDetailsResponse details =
                rendezVousService.trouverDetails(id);

        return ResponseEntity.ok(details);
    }
}
