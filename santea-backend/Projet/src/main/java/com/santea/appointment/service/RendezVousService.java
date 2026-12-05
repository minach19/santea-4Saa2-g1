
package com.santea.appointment.service;

import com.santea.appointment.client.UserClient;
import com.santea.appointment.dto.UserVerification;
import com.santea.appointment.dto.RendezVousRequest;
import com.santea.appointment.dto.RendezVousDetailsResponse;

import com.santea.appointment.enums.StatusRendezVous;
import com.santea.appointment.exception.RendezVousNotFoundException;
import com.santea.appointment.exception.BusinessException;

import com.santea.appointment.event.RendezVousCreatedEvent;
import com.santea.appointment.event.AppointmentConfirmedEvent;
import com.santea.appointment.event.AppointmentEventPublisher;

import com.santea.appointment.messaging.RendezVousEventPublisher;

import com.santea.appointment.model.RendezVous;
import com.santea.appointment.model.Consultation;

import com.santea.appointment.repository.RendezVousRepository;
import com.santea.appointment.repository.ConsultationRepository;

import feign.FeignException;

import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

@Service
public class RendezVousService {

    private final RendezVousRepository rendezVousRepository;
    private final ConsultationRepository consultationRepository;
    private final UserClient userClient;
    private final RendezVousEventPublisher eventPublisher;
    private final AppointmentEventPublisher appointmentEventPublisher;

    public RendezVousService(
            RendezVousRepository rendezVousRepository,
            ConsultationRepository consultationRepository,
            UserClient userClient,
            RendezVousEventPublisher eventPublisher,
            AppointmentEventPublisher appointmentEventPublisher) {

        this.rendezVousRepository = rendezVousRepository;
        this.consultationRepository = consultationRepository;
        this.userClient = userClient;
        this.eventPublisher = eventPublisher;
        this.appointmentEventPublisher = appointmentEventPublisher;
    }

    // Vérifier l'existence, l'activité et le rôle d'un utilisateur
    private void verifierUtilisateur(String userId, String roleAttendu) {

        if (!StringUtils.hasText(userId)) {
            throw new BusinessException(
                    "L'identifiant de l'utilisateur est obligatoire"
            );
        }

        Long id;

        try {
            id = Long.valueOf(userId);
        } catch (NumberFormatException e) {
            throw new BusinessException(
                    "L'identifiant de l'utilisateur doit être numérique : " + userId
            );
        }

        UserVerification verification;

        try {
            verification = userClient.verifierUtilisateur(id, roleAttendu);
        } catch (FeignException e) {
            throw new BusinessException(
                    "Impossible de vérifier l'utilisateur auprès de User Service. Réessayez plus tard."
            );
        }

        if (verification == null || !verification.existe()) {
            throw new BusinessException("Utilisateur introuvable : " + id);
        }

        if (!verification.actif()) {
            throw new BusinessException(
                    "Le compte utilisateur " + id + " est inactif"
            );
        }

        if (!verification.roleValide()) {
            throw new BusinessException(
                    "L'utilisateur " + id + " ne possède pas le rôle " + roleAttendu
            );
        }
    }

    // Vérifier que le rendez-vous concerne exactement un professionnel
    private void verifierProfessionnel(RendezVousRequest request) {

        boolean medecinRenseigne =
                StringUtils.hasText(request.getDoctorId());

        boolean nutritionnisteRenseigne =
                StringUtils.hasText(request.getNutritionistId());

        if (medecinRenseigne == nutritionnisteRenseigne) {
            throw new BusinessException(
                    "Vous devez renseigner soit doctorId, soit nutritionistId, mais pas les deux"
            );
        }

        if (medecinRenseigne) {
            verifierUtilisateur(request.getDoctorId(), "MEDECIN");
        } else {
            verifierUtilisateur(request.getNutritionistId(), "NUTRITIONNISTE");
        }
    }

    // Rechercher un rendez-vous par ID
    public Optional<RendezVous> trouverParId(String id) {
        return rendezVousRepository.findById(id);
    }

    // Créer un rendez-vous
    public RendezVous creerRendezVous(RendezVousRequest request) {

        verifierUtilisateur(request.getPatientId(), "PATIENT");
        verifierProfessionnel(request);

        verifierHeures(request.getHeureDebut(), request.getHeureFin());

        String date = request.getDateRendezVous().toString();

        verifierDisponibilite(
                request.getDoctorId(),
                request.getNutritionistId(),
                date,
                request.getHeureDebut(),
                request.getHeureFin(),
                null
        );

        RendezVous rendezVous = new RendezVous();

        rendezVous.setPatientId(request.getPatientId());
        rendezVous.setDoctorId(request.getDoctorId());
        rendezVous.setNutritionistId(request.getNutritionistId());
        rendezVous.setDateRendezVous(date);
        rendezVous.setHeureDebut(request.getHeureDebut());
        rendezVous.setHeureFin(request.getHeureFin());
        rendezVous.setMotif(request.getMotif());
        rendezVous.setStatus(StatusRendezVous.PENDING);

        RendezVous rendezVousEnregistre =
                rendezVousRepository.save(rendezVous);

        RendezVousCreatedEvent event = new RendezVousCreatedEvent(
                rendezVousEnregistre.getId(),
                rendezVousEnregistre.getPatientId(),
                rendezVousEnregistre.getDoctorId(),
                rendezVousEnregistre.getNutritionistId(),
                LocalDate.parse(rendezVousEnregistre.getDateRendezVous()),
                rendezVousEnregistre.getHeureDebut(),
                rendezVousEnregistre.getHeureFin(),
                rendezVousEnregistre.getMotif()
        );

        eventPublisher.publierRendezVousCree(event);

        return rendezVousEnregistre;
    }

    // Rechercher les rendez-vous d'un patient
    public List<RendezVous> trouverParPatient(String patientId) {
        return rendezVousRepository.findByPatientId(patientId);
    }

    // Rechercher les rendez-vous d'un médecin
    public List<RendezVous> trouverParMedecin(String doctorId) {
        return rendezVousRepository.findByDoctorId(doctorId);
    }

    // Rechercher les rendez-vous d'un nutritionniste
    public List<RendezVous> trouverParNutritionniste(String nutritionistId) {
        return rendezVousRepository.findByNutritionistId(nutritionistId);
    }

    // Rechercher les rendez-vous par statut
    public List<RendezVous> trouverParStatut(StatusRendezVous status) {
        return rendezVousRepository.findByStatus(status);
    }

    // Modifier un rendez-vous
    public RendezVous modifierRendezVous(
            String id,
            RendezVousRequest request) {

        RendezVous rendezVous = rendezVousRepository.findById(id)
                .orElseThrow(() -> new RendezVousNotFoundException(
                        "Rendez-vous introuvable"
                ));

        if (rendezVous.getStatus() == StatusRendezVous.CANCELLED) {
            throw new BusinessException(
                    "Impossible de modifier un rendez-vous annulé"
            );
        }

        verifierUtilisateur(request.getPatientId(), "PATIENT");
        verifierProfessionnel(request);

        verifierHeures(request.getHeureDebut(), request.getHeureFin());

        String date = request.getDateRendezVous().toString();

        verifierDisponibilite(
                request.getDoctorId(),
                request.getNutritionistId(),
                date,
                request.getHeureDebut(),
                request.getHeureFin(),
                id
        );

        rendezVous.setPatientId(request.getPatientId());
        rendezVous.setDoctorId(request.getDoctorId());
        rendezVous.setNutritionistId(request.getNutritionistId());
        rendezVous.setDateRendezVous(date);
        rendezVous.setHeureDebut(request.getHeureDebut());
        rendezVous.setHeureFin(request.getHeureFin());
        rendezVous.setMotif(request.getMotif());

        return rendezVousRepository.save(rendezVous);
    }

    // Annuler un rendez-vous
    public RendezVous annulerRendezVous(String id) {

        RendezVous rendezVous = rendezVousRepository.findById(id)
                .orElseThrow(() -> new RendezVousNotFoundException(
                        "Rendez-vous introuvable"
                ));

        if (rendezVous.getStatus() == StatusRendezVous.COMPLETED) {
            throw new BusinessException(
                    "Impossible d'annuler un rendez-vous terminé"
            );
        }

        rendezVous.setStatus(StatusRendezVous.CANCELLED);

        return rendezVousRepository.save(rendezVous);
    }

    // Confirmer un rendez-vous et publier l'événement
    public RendezVous confirmerRendezVous(String id) {

        RendezVous rendezVous = rendezVousRepository.findById(id)
                .orElseThrow(() -> new RendezVousNotFoundException(
                        "Rendez-vous introuvable"
                ));

        if (rendezVous.getStatus() != StatusRendezVous.PENDING) {
            throw new BusinessException(
                    "Seuls les rendez-vous en attente peuvent être confirmés"
            );
        }

        rendezVous.setStatus(StatusRendezVous.CONFIRMED);

        RendezVous rendezVousConfirme =
                rendezVousRepository.save(rendezVous);

        AppointmentConfirmedEvent event = new AppointmentConfirmedEvent(
                rendezVousConfirme.getId(),
                rendezVousConfirme.getPatientId(),
                rendezVousConfirme.getDoctorId(),
                rendezVousConfirme.getNutritionistId(),
                LocalDate.parse(rendezVousConfirme.getDateRendezVous()),
                rendezVousConfirme.getHeureDebut(),
                rendezVousConfirme.getHeureFin(),
                rendezVousConfirme.getMotif()
        );

        appointmentEventPublisher.publierRendezVousConfirme(event);

        return rendezVousConfirme;
    }

    // Vérifier les heures
    private void verifierHeures(String heureDebut, String heureFin) {

        LocalTime debut;
        LocalTime fin;

        try {
            debut = LocalTime.parse(heureDebut);
            fin = LocalTime.parse(heureFin);
        } catch (Exception e) {
            throw new BusinessException(
                    "Format d'heure invalide. Utilisez HH:mm, par exemple 10:30"
            );
        }

        if (!fin.isAfter(debut)) {
            throw new BusinessException(
                    "L'heure de fin doit être supérieure à l'heure de début"
            );
        }
    }

    // Vérifier les conflits horaires du médecin ou du nutritionniste
    private void verifierDisponibilite(
            String doctorId,
            String nutritionistId,
            String dateRendezVous,
            String heureDebut,
            String heureFin,
            String idExclu) {

        List<RendezVous> rendezVousExistants;

        if (StringUtils.hasText(doctorId)) {
            rendezVousExistants =
                    rendezVousRepository.findByDoctorIdAndDateRendezVous(
                            doctorId,
                            dateRendezVous
                    );
        } else {
            rendezVousExistants =
                    rendezVousRepository.findByNutritionistIdAndDateRendezVous(
                            nutritionistId,
                            dateRendezVous
                    );
        }

        LocalTime nouveauDebut = LocalTime.parse(heureDebut);
        LocalTime nouvelleFin = LocalTime.parse(heureFin);

        for (RendezVous existant : rendezVousExistants) {

            if (idExclu != null && idExclu.equals(existant.getId())) {
                continue;
            }

            if (existant.getStatus() == StatusRendezVous.CANCELLED) {
                continue;
            }

            LocalTime debutExistant =
                    LocalTime.parse(existant.getHeureDebut());

            LocalTime finExistant =
                    LocalTime.parse(existant.getHeureFin());

            boolean chevauchement =
                    nouveauDebut.isBefore(finExistant)
                            && nouvelleFin.isAfter(debutExistant);

            if (chevauchement) {
                String professionnel = StringUtils.hasText(doctorId)
                        ? "Ce médecin"
                        : "Ce nutritionniste";

                throw new BusinessException(
                        professionnel + " possède déjà un rendez-vous à cet horaire"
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
                    "Rendez-vous introuvable"
            );
        }

        rendezVousRepository.deleteById(id);
    }

    // Récupérer un rendez-vous avec sa consultation
    public RendezVousDetailsResponse trouverDetails(String id) {

        RendezVous rendezVous = rendezVousRepository.findById(id)
                .orElseThrow(() -> new RendezVousNotFoundException(
                        "Rendez-vous introuvable"
                ));

        Consultation consultation = consultationRepository
                .findByRendezVousId(id)
                .orElse(null);

        return new RendezVousDetailsResponse(rendezVous, consultation);
    }
}
