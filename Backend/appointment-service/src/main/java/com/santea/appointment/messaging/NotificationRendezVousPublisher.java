package com.santea.appointment.messaging;

import com.santea.appointment.client.UserClient;
import com.santea.appointment.config.RabbitMQConfig;
import com.santea.appointment.dto.ContactPatient;
import com.santea.appointment.model.RendezVous;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import tools.jackson.databind.ObjectMapper;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Previent le module notifications (analyse-service) par RabbitMQ.
 * Un echec n'annule jamais l'operation sur le rendez-vous. Le motif, medical, n'est pas transmis.
 */
@Component
public class NotificationRendezVousPublisher {

    private static final Logger log = LoggerFactory.getLogger(NotificationRendezVousPublisher.class);

    private final RabbitTemplate rabbitTemplate;
    private final ObjectMapper objectMapper;
    private final UserClient userClient;

    public NotificationRendezVousPublisher(RabbitTemplate rabbitTemplate, ObjectMapper objectMapper, UserClient userClient) {
        this.rabbitTemplate = rabbitTemplate;
        this.objectMapper = objectMapper;
        this.userClient = userClient;
    }

    public void publierCree(RendezVous rdv) { publier(RabbitMQConfig.CREATED_ROUTING_KEY, rdv); }

    public void publierConfirme(RendezVous rdv) { publier(RabbitMQConfig.CONFIRMED_ROUTING_KEY, rdv); }

    public void publierAnnule(RendezVous rdv) { publier(RabbitMQConfig.CANCELLED_ROUTING_KEY, rdv); }

    /**
     * Demande l'e-mail de confirmation. L'adresse est lue avec le jeton de la personne qui confirme,
     * et part dans un message a part : elle n'atteint que la file des e-mails.
     */
    public void demanderEmailConfirmation(RendezVous rdv) {
        try {
            String jeton = RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes requete
                    ? requete.getRequest().getHeader(HttpHeaders.AUTHORIZATION) : null;
            if (jeton == null) {
                log.warn("E-mail du rendez-vous {} non demande : aucun jeton", rdv.getId());
                return;
            }
            ContactPatient patient = userClient.contact(rdv.getPatientId(), jeton);
            Map<String, Object> message = evenement(rdv);
            message.put("email", patient.email());
            message.put("prenom", patient.prenom());
            message.put("nutrition", false);
            envoyer(RabbitMQConfig.EMAIL_ROUTING_KEY, message);
        } catch (RuntimeException e) {
            log.warn("E-mail du rendez-vous {} non demande : {}", rdv.getId(), e.getClass().getSimpleName());
        }
    }

    private void publier(String cle, RendezVous rdv) {
        try {
            envoyer(cle, evenement(rdv));
        } catch (RuntimeException e) {
            log.warn("Evenement {} non envoye pour le rendez-vous {} : {}", cle, rdv.getId(), e.getMessage());
        }
    }

    private void envoyer(String cle, Map<String, Object> message) {
        rabbitTemplate.convertAndSend(RabbitMQConfig.APPOINTMENT_EXCHANGE, cle, objectMapper.writeValueAsString(message));
    }

    private static Map<String, Object> evenement(RendezVous rdv) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("rendezVousId", rdv.getId());
        m.put("patientId", rdv.getPatientId());
        m.put("doctorId", rdv.getDoctorId());
        m.put("dateRendezVous", rdv.getDateRendezVous());
        m.put("heureDebut", rdv.getHeureDebut());
        return m;
    }
}
