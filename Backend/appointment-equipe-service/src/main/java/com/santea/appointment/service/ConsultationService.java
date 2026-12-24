
package com.santea.appointment.service;

import com.santea.appointment.repository.ConsultationRepository;
import com.santea.appointment.repository.RendezVousRepository;
import com.santea.appointment.model.Consultation;
import com.santea.appointment.model.RendezVous;
import com.santea.appointment.dto.ConsultationRequest;
import com.santea.appointment.enums.StatusRendezVous;
import com.santea.appointment.exception.ConsultationNotFoundException;
import com.santea.appointment.exception.RendezVousNotFoundException;
import com.santea.appointment.event.ConsultationCompletedEvent;
import com.santea.appointment.event.ConsultationEventPublisher;

import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.Optional;
import java.util.List;

@Service
public class ConsultationService {

    private final ConsultationRepository consultationRepository;
    private final RendezVousRepository rendezVousRepository;
    private final ConsultationEventPublisher consultationEventPublisher;

    public ConsultationService(
            ConsultationRepository consultationRepository,
            RendezVousRepository rendezVousRepository,
            ConsultationEventPublisher consultationEventPublisher) {

        this.consultationRepository = consultationRepository;
        this.rendezVousRepository = rendezVousRepository;
        this.consultationEventPublisher = consultationEventPublisher;
    }

    // Créer une consultation et publier l'événement
    public Consultation creerConsultation(ConsultationRequest request) {

        // 1. Vérifier que le rendez-vous existe
        RendezVous rendezVous = rendezVousRepository
                .findById(request.getRendezVousId())
                .orElseThrow(() ->
                        new RendezVousNotFoundException(
                                "Rendez-vous introuvable avec ID : "
                                        + request.getRendezVousId()));

        // 2. Vérifier que le rendez-vous est confirmé
        if (rendezVous.getStatus() != StatusRendezVous.CONFIRMED) {
            throw new RuntimeException(
                    "La consultation nécessite un rendez-vous confirmé");
        }

        // 3. Vérifier qu'une consultation n'existe pas déjà
        if (consultationRepository
                .findByRendezVousId(request.getRendezVousId())
                .isPresent()) {

            throw new RuntimeException(
                    "Une consultation existe déjà pour ce rendez-vous");
        }

        // 4. Vérifier la durée
        if (request.getDuree() <= 0) {
            throw new RuntimeException(
                    "La durée de consultation doit être positive");
        }

        // 5. Créer la consultation
        Consultation consultation = new Consultation();

        consultation.setRendezVousId(request.getRendezVousId());
        consultation.setDiagnostic(request.getDiagnostic());
        consultation.setObservations(request.getObservations());
        consultation.setRecommandations(request.getRecommandations());
        consultation.setDateConsultation(request.getDateConsultation());
        consultation.setDuree(request.getDuree());

        // 6. Enregistrer la consultation
        Consultation consultationEnregistree =
                consultationRepository.save(consultation);

        // 7. Passer le rendez-vous au statut terminé
        rendezVous.setStatus(StatusRendezVous.COMPLETED);
        rendezVousRepository.save(rendezVous);

        // 8. Préparer l'événement
        ConsultationCompletedEvent event =
                new ConsultationCompletedEvent(
                        consultationEnregistree.getId(),
                        rendezVous.getId(),
                        rendezVous.getPatientId(),
                        rendezVous.getDoctorId(),
                        consultationEnregistree.getDiagnostic(),
                        consultationEnregistree.getRecommandations(),
                        LocalDate.parse(
                                consultationEnregistree.getDateConsultation()
                        )
                );

        // 9. Publier l'événement dans RabbitMQ
        consultationEventPublisher.publierConsultationTerminee(event);

        return consultationEnregistree;
    }

    // Rechercher une consultation par son ID
    public Consultation trouverParId(String id) {

        return consultationRepository.findById(id)
                .orElseThrow(() ->
                        new ConsultationNotFoundException(
                                "Consultation introuvable avec ID : " + id));
    }

    // Modifier une consultation
    public Consultation modifierConsultation(
            String id, ConsultationRequest request) {

        Consultation consultation = consultationRepository.findById(id)
                .orElseThrow(() ->
                        new ConsultationNotFoundException(
                                "Consultation introuvable avec ID : " + id));

        if (request.getDuree() <= 0) {
            throw new RuntimeException(
                    "La durée de consultation doit être positive");
        }

        consultation.setDiagnostic(request.getDiagnostic());
        consultation.setObservations(request.getObservations());
        consultation.setRecommandations(request.getRecommandations());
        consultation.setDateConsultation(request.getDateConsultation());
        consultation.setDuree(request.getDuree());

        return consultationRepository.save(consultation);
    }

    // Afficher toutes les consultations
    public List<Consultation> afficherToutes() {
        return consultationRepository.findAll();
    }

    // Rechercher une consultation par l'ID du rendez-vous
    public Optional<Consultation> trouverParRendezVousId(
            String rendezVousId) {

        return consultationRepository.findByRendezVousId(rendezVousId);
    }


    public List<Consultation> trouverParMedecin(String doctorId) {

        // 1. Récupérer les rendez-vous du médecin
        List<RendezVous> rendezVous =
                rendezVousRepository.findByDoctorId(doctorId);

        // 2. Récupérer les consultations associées
        return rendezVous.stream()
                .map(rdv -> consultationRepository
                        .findByRendezVousId(rdv.getId()))
                .filter(Optional::isPresent)
                .map(Optional::get)
                .toList();
    }

}
