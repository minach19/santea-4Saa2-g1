package com.santea.appointment.controller;

import com.santea.appointment.model.Consultation;
import com.santea.appointment.securite.Acces;
import com.santea.appointment.service.ConsultationService;
import com.santea.appointment.dto.ConsultationRequest;

import jakarta.validation.Valid;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/consultations")
public class ConsultationController {

    private final ConsultationService consultationService;
    private final Acces acces;

    public ConsultationController(ConsultationService consultationService, Acces acces) {
        this.consultationService = consultationService;
        this.acces = acces;
    }

    // Ajouter une consultation
    @PostMapping
    public ResponseEntity<Consultation> ajouter(
            @Valid @RequestBody ConsultationRequest request) {

        acces.gerer(request.getRendezVousId());
        Consultation nouvelleConsultation =
                consultationService.creerConsultation(request);

        return ResponseEntity.ok(nouvelleConsultation);
    }

    // Rechercher une consultation par son ID
    @GetMapping("/{id}")
    public ResponseEntity<Consultation> rechercherParId(
            @PathVariable String id) {

        acces.lireConsultation(id);
        Consultation consultation =
                consultationService.trouverParId(id);

        return ResponseEntity.ok(consultation);
    }

    // Afficher toutes les consultations
    @GetMapping
    public List<Consultation> afficherToutes() {
        return consultationService.afficherToutes();
    }

    // Modifier une consultation
    @PutMapping("/{id}")
    public ResponseEntity<Consultation> modifier(
            @PathVariable String id,
            @Valid @RequestBody ConsultationRequest request) {

        acces.gererConsultation(id);
        Consultation consultation =
                consultationService.modifierConsultation(id, request);

        return ResponseEntity.ok(consultation);
    }

    // Rechercher une consultation par l'ID du rendez-vous
    @GetMapping("/rendezvous/{rendezVousId}")
    public ResponseEntity<Consultation> rechercherParRendezVousId(
            @PathVariable String rendezVousId) {

        acces.lire(rendezVousId);
        return consultationService
                .trouverParRendezVousId(rendezVousId)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @GetMapping("/medecin/{doctorId}")
    public List<Consultation> rechercherParMedecin(
            @PathVariable String doctorId) {
        acces.lireProfessionnel(doctorId);
        return consultationService.trouverParMedecin(doctorId);
    }

    

}