
package com.santea.appointment.service;

import com.santea.appointment.repository.RendezVousRepository;
import com.santea.appointment.repository.ConsultationRepository;

import com.santea.appointment.model.RendezVous;
import com.santea.appointment.model.Consultation;

import com.santea.appointment.dto.RendezVousRequest;
import com.santea.appointment.dto.RendezVousDetailsResponse;

import com.santea.appointment.enums.StatusRendezVous;
import com.santea.appointment.messaging.NotificationRendezVousPublisher;

import org.springframework.stereotype.Service;

import java.util.Optional;
import java.util.List;
import java.time.LocalTime;

import com.santea.appointment.exception.RendezVousNotFoundException;
import com.santea.appointment.exception.BusinessException;

@Service
public class RendezVousService {

    private final RendezVousRepository rendezVousRepository;
    private final ConsultationRepository consultationRepository;
    private final NotificationRendezVousPublisher notifications;

    public RendezVousService(
            RendezVousRepository rendezVousRepository,
            ConsultationRepository consultationRepository,
            NotificationRendezVousPublisher notifications) {

        this.rendezVousRepository = rendezVousRepository;
        this.consultationRepository = consultationRepository;
        this.notifications = notifications;
    }

    // Rechercher un rendez-vous par ID
    public Optional<RendezVous> trouverParId(String id) {
        return rendezVousRepository.findById(id);
    }

    // Créer un rendez-vous
    public RendezVous creerRendezVous(RendezVousRequest request) {

        verifierHeures(request.getHeureDebut(), request.getHeureFin());

        verifierDisponibilite(
                request.getDoctorId(),
                request.getDateRendezVous().toString(),
                request.getHeureDebut(),
                request.getHeureFin(),
                null
        );

        RendezVous rendezVous = new RendezVous();

        rendezVous.setPatientId(request.getPatientId());
        rendezVous.setDoctorId(request.getDoctorId());
        rendezVous.setDateRendezVous(request.getDateRendezVous().toString());
        rendezVous.setHeureDebut(request.getHeureDebut());
        rendezVous.setHeureFin(request.getHeureFin());
        rendezVous.setMotif(request.getMotif());
        rendezVous.setStatus(StatusRendezVous.PENDING);

        RendezVous enregistre = rendezVousRepository.save(rendezVous);
        notifications.publierCree(enregistre);
        return enregistre;
    }

    // Rechercher les rendez-vous d'un patient
    public List<RendezVous> trouverParPatient(String patientId) {
        return rendezVousRepository.findByPatientId(patientId);
    }

    // Rechercher les rendez-vous d'un médecin
    public List<RendezVous> trouverParMedecin(String doctorId) {
        return rendezVousRepository.findByDoctorId(doctorId);
    }

    // Rechercher les rendez-vous par statut
    public List<RendezVous> trouverParStatut(StatusRendezVous status) {
        return rendezVousRepository.findByStatus(status);
    }

    // Modifier un rendez-vous
    public RendezVous modifierRendezVous(String id, RendezVousRequest request) {

        RendezVous rendezVous = rendezVousRepository.findById(id)
                .orElseThrow(() -> new RendezVousNotFoundException(
                        "Rendez-vous introuvable"));

        if (rendezVous.getStatus() == StatusRendezVous.CANCELLED) {
            throw new RuntimeException("Impossible de modifier un rendez-vous annulé");
        }

        verifierHeures(request.getHeureDebut(), request.getHeureFin());

        verifierDisponibilite(
                request.getDoctorId(),
                request.getDateRendezVous().toString(),
                request.getHeureDebut(),
                request.getHeureFin(),
                id
        );

        rendezVous.setPatientId(request.getPatientId());
        rendezVous.setDoctorId(request.getDoctorId());
        rendezVous.setDateRendezVous(request.getDateRendezVous().toString());
        rendezVous.setHeureDebut(request.getHeureDebut());
        rendezVous.setHeureFin(request.getHeureFin());
        rendezVous.setMotif(request.getMotif());

        return rendezVousRepository.save(rendezVous);
    }

    // Annuler un rendez-vous
    public RendezVous annulerRendezVous(String id) {

        RendezVous rendezVous = rendezVousRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Rendez-vous introuvable"));

        if (rendezVous.getStatus() == StatusRendezVous.COMPLETED) {
            throw new RuntimeException("Impossible d'annuler un rendez-vous terminé");
        }

        rendezVous.setStatus(StatusRendezVous.CANCELLED);

        RendezVous annule = rendezVousRepository.save(rendezVous);
        notifications.publierAnnule(annule);
        return annule;
    }

    // Confirmer un rendez-vous
    public RendezVous confirmerRendezVous(String id) {

        RendezVous rendezVous = rendezVousRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Rendez-vous introuvable"));

        if (rendezVous.getStatus() != StatusRendezVous.PENDING) {
            throw new RuntimeException("Seuls les rendez-vous en attente peuvent être confirmés");
        }

        rendezVous.setStatus(StatusRendezVous.CONFIRMED);

        RendezVous confirme = rendezVousRepository.save(rendezVous);
        notifications.publierConfirme(confirme);
        notifications.demanderEmailConfirmation(confirme);
        return confirme;
    }

    // Vérifier les heures
    private void verifierHeures(String heureDebut, String heureFin) {

        LocalTime debut = LocalTime.parse(heureDebut);
        LocalTime fin = LocalTime.parse(heureFin);

        if (!fin.isAfter(debut)) {
            throw new RuntimeException(
                    "L'heure de fin doit être supérieure à l'heure de début"
            );
        }
    }

    // Vérifier les conflits horaires
    private void verifierDisponibilite(
            String doctorId,
            String dateRendezVous,
            String heureDebut,
            String heureFin,
            String idExclu) {

        List<RendezVous> rendezVousExistants =
                rendezVousRepository.findByDoctorIdAndDateRendezVous(
                        doctorId, dateRendezVous
                );

        LocalTime nouveauDebut = LocalTime.parse(heureDebut);
        LocalTime nouvelleFin = LocalTime.parse(heureFin);

        for (RendezVous existant : rendezVousExistants) {

            if (idExclu != null && idExclu.equals(existant.getId())) {
                continue;
            }

            if (existant.getStatus() == StatusRendezVous.CANCELLED) {
                continue;
            }

            LocalTime debutExistant = LocalTime.parse(existant.getHeureDebut());
            LocalTime finExistant = LocalTime.parse(existant.getHeureFin());

            boolean chevauchement =
                    nouveauDebut.isBefore(finExistant)
                            && nouvelleFin.isAfter(debutExistant);

            if (chevauchement) {
                throw new RuntimeException(
                        "Ce médecin possède déjà un rendez-vous à cet horaire"
                );
            }
        }
    }

    // Afficher tous les rendez-vous
    public List<RendezVous> afficherTous() {
        return rendezVousRepository.findAll();
    }

    // Supprimer un rendez-vous
    public void supprimer(String id) {

        if (!rendezVousRepository.existsById(id)) {
            throw new RendezVousNotFoundException(
                    "Rendez-vous introuvable");
        }

        rendezVousRepository.deleteById(id);
    }

    // Récupérer un rendez-vous avec sa consultation
    public RendezVousDetailsResponse trouverDetails(String id) {

        RendezVous rendezVous = rendezVousRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Rendez-vous introuvable"));

        Consultation consultation = consultationRepository
                .findByRendezVousId(id)
                .orElse(null);

        return new RendezVousDetailsResponse(rendezVous, consultation);
    }
}
