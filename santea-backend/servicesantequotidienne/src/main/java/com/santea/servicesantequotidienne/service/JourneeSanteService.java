
package com.santea.servicesantequotidienne.service;

import com.santea.servicesantequotidienne.client.UserClient;
import com.santea.servicesantequotidienne.dto.UserVerification;
import com.santea.servicesantequotidienne.entity.JourneeSante;
import com.santea.servicesantequotidienne.messaging.ImcCalculationRequested;
import com.santea.servicesantequotidienne.repository.JourneeSanteRepository;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
public class JourneeSanteService {

    private final JourneeSanteRepository journeeSanteRepository;
    private final UserClient userClient;
    private final ApplicationEventPublisher eventPublisher;

    public JourneeSanteService(
            JourneeSanteRepository journeeSanteRepository,
            UserClient userClient,
            ApplicationEventPublisher eventPublisher) {

        this.journeeSanteRepository = journeeSanteRepository;
        this.userClient = userClient;
        this.eventPublisher = eventPublisher;
    }

    // Créer une journée de santé
    @Transactional
    public JourneeSante creerJournee(JourneeSante journee) {

        verifierPatient(journee.getUserId());

        if (journee.getPoids() != null
                && journee.getTaille() != null
                && journee.getTaille() > 0) {

            float imc = journee.getPoids()
                    / (journee.getTaille() * journee.getTaille());

            journee.setImc(imc);
        }

        JourneeSante journeeEnregistree =
                journeeSanteRepository.save(journee);

        eventPublisher.publishEvent(
                new ImcCalculationRequested(journeeEnregistree.getId())
        );

        return journeeEnregistree;
    }

    @Transactional
    public JourneeSante trouverOuCreerJournee(Long userId, LocalDate date) {
        if (userId == null) {
            throw new IllegalArgumentException("L'identifiant de l'utilisateur est obligatoire");
        }
        if (date == null) {
            throw new IllegalArgumentException("La date de la journée est obligatoire");
        }

        verifierPatient(userId);

        return journeeSanteRepository.findByUserIdAndDate(userId, date)
                .stream()
                .findFirst()
                .orElseGet(() -> journeeSanteRepository.save(
                        JourneeSante.builder()
                                .userId(userId)
                                .date(date)
                                .build()));
    }

    private void verifierPatient(Long userId) {
        UserVerification utilisateur =
                userClient.verifierUtilisateur(userId, "PATIENT");

        if (utilisateur == null
                || !utilisateur.existe()
                || !utilisateur.actif()
                || !utilisateur.roleValide()) {
            throw new IllegalArgumentException(
                    "Utilisateur inexistant, inactif ou n'ayant pas le rôle PATIENT"
            );
        }
    }

    // Afficher toutes les journées
    public List<JourneeSante> afficherToutesLesJournees() {
        return journeeSanteRepository.findAll();
    }

    // Afficher les journées d'un patient
    public List<JourneeSante> afficherJourneesParUtilisateur(Long userId) {
        return journeeSanteRepository.findByUserId(userId);
    }

    // Rechercher une journée par son identifiant
    public JourneeSante rechercherParId(Long id) {
        return journeeSanteRepository.findById(id)
                .orElseThrow(() ->
                        new IllegalArgumentException("Journée de santé introuvable"));
    }

    // Rechercher les journées d'un patient à une date précise
    public List<JourneeSante> rechercherParDate(Long userId, LocalDate date) {
        return journeeSanteRepository.findByUserIdAndDate(userId, date);
    }

    // Modifier une journée de santé
    public JourneeSante modifierJournee(Long id, JourneeSante nouvellesDonnees) {

        JourneeSante journee = rechercherParId(id);

        journee.setDate(nouvellesDonnees.getDate());
        journee.setPoids(nouvellesDonnees.getPoids());
        journee.setTaille(nouvellesDonnees.getTaille());
        journee.setTensionSystolique(nouvellesDonnees.getTensionSystolique());
        journee.setTensionDiastolique(nouvellesDonnees.getTensionDiastolique());
        journee.setStep(nouvellesDonnees.getStep());
        journee.setSommeil(nouvellesDonnees.getSommeil());
        journee.setActivitePhysique(nouvellesDonnees.getActivitePhysique());
        journee.setEauBue(nouvellesDonnees.getEauBue());
        journee.setCalories(nouvellesDonnees.getCalories());
        journee.setStress(nouvellesDonnees.getStress());
        journee.setHumeur(nouvellesDonnees.getHumeur());
        journee.setAlimentation(nouvellesDonnees.getAlimentation());

        if (journee.getPoids() != null
                && journee.getTaille() != null
                && journee.getTaille() > 0) {

            float imc = journee.getPoids()
                    / (journee.getTaille() * journee.getTaille());

            journee.setImc(imc);
        } else {
            journee.setImc(null);
        }

        return journeeSanteRepository.save(journee);
    }

    // Calculer l'IMC d'une journée
    public JourneeSante calculerImcPourJournee(Long id) {

        JourneeSante journee = rechercherParId(id);

        if (journee.getPoids() == null
                || journee.getTaille() == null
                || journee.getTaille() <= 0) {
            throw new IllegalArgumentException(
                    "Le poids et une taille valide sont nécessaires pour calculer l'IMC"
            );
        }

        float imc = journee.getPoids()
                / (journee.getTaille() * journee.getTaille());

        journee.setImc(imc);

        return journeeSanteRepository.save(journee);
    }

    // Supprimer une journée
    public void supprimerJournee(Long id) {
        if (!journeeSanteRepository.existsById(id)) {
            throw new IllegalArgumentException("Journée de santé introuvable");
        }

        journeeSanteRepository.deleteById(id);
    }
}
