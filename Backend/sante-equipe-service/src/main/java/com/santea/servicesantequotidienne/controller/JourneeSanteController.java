
package com.santea.servicesantequotidienne.controller;

import com.santea.servicesantequotidienne.entity.JourneeSante;
import com.santea.servicesantequotidienne.service.JourneeSanteService;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/journees-sante")
public class JourneeSanteController {

    private final JourneeSanteService journeeSanteService;

    public JourneeSanteController(JourneeSanteService journeeSanteService) {
        this.journeeSanteService = journeeSanteService;
    }

    // Créer une journée de santé
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public JourneeSante creerJournee(@RequestBody JourneeSante journee) {
        return journeeSanteService.creerJournee(journee);
    }

    // Afficher toutes les journées
    @GetMapping
    public List<JourneeSante> afficherToutesLesJournees() {
        return journeeSanteService.afficherToutesLesJournees();
    }

    // Afficher les journées d'un patient
    @GetMapping("/utilisateur/{userId}")
    public List<JourneeSante> afficherJourneesParUtilisateur(
            @PathVariable Long userId) {
        return journeeSanteService.afficherJourneesParUtilisateur(userId);
    }

    // Rechercher les journées d'un patient par date
    @GetMapping("/utilisateur/{userId}/date/{date}")
    public List<JourneeSante> rechercherParDate(
            @PathVariable Long userId,
            @PathVariable LocalDate date) {
        return journeeSanteService.rechercherParDate(userId, date);
    }

    // Rechercher une journée par ID
    @GetMapping("/{id}")
    public JourneeSante rechercherParId(@PathVariable Long id) {
        return journeeSanteService.rechercherParId(id);
    }

    // Modifier une journée
    @PutMapping("/{id}")
    public JourneeSante modifierJournee(
            @PathVariable Long id,
            @RequestBody JourneeSante nouvellesDonnees) {
        return journeeSanteService.modifierJournee(id, nouvellesDonnees);
    }

    // Calculer l'IMC
    @PutMapping("/{id}/calculer-imc")
    public JourneeSante calculerImc(@PathVariable Long id) {
        return journeeSanteService.calculerImcPourJournee(id);
    }

    // Supprimer une journée
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void supprimerJournee(@PathVariable Long id) {
        journeeSanteService.supprimerJournee(id);
    }
}
