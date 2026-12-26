package org.example.coaching.messaging;

import lombok.extern.slf4j.Slf4j;
import org.example.coaching.config.RabbitMQConfig;
import org.example.coaching.entity.ProgrammeSportif;
import org.example.coaching.entity.StatutProgramme;
import org.example.coaching.repository.ProgrammeRepository;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Recoit ConsultationCompleted (Appointment) : le coach prend connaissance de la fin d'une consultation
 * et peut adapter les programmes en cours du patient. Aucun programme n'est modifie automatiquement :
 * l'evenement fournit seulement une information exploitable. Ne publie rien, n'appelle aucun service.
 */
@Slf4j
@Component
@ConditionalOnProperty(name = "coaching.rabbitmq.enabled", havingValue = "true")
public class ConsultationEventConsumer {

    private static final int EVENEMENTS_RETENUS = 1000;

    private final ProgrammeRepository programmeRepository;

    /** Derniers eventId traites : RabbitMQ peut livrer deux fois le meme message (oublie au redemarrage). */
    private final Set<UUID> dejaRecus = Collections.synchronizedSet(Collections.newSetFromMap(
            new LinkedHashMap<>() {
                @Override
                protected boolean removeEldestEntry(Map.Entry<UUID, Boolean> plusAncien) {
                    return size() > EVENEMENTS_RETENUS;
                }
            }));

    public ConsultationEventConsumer(ProgrammeRepository programmeRepository) {
        this.programmeRepository = programmeRepository;
    }

    /** Un message invalide est refuse sans etre relu : il part dans la DLQ. */
    @RabbitListener(queues = RabbitMQConfig.QUEUE_CONSULTATION)
    public void recevoir(DomainEvent event) {
        if (event == null || event.eventId() == null || event.payload() == null
                || !RabbitMQConfig.CONSULTATION_TERMINEE.equals(event.eventType())) {
            throw new AmqpRejectAndDontRequeueException("Evenement incomplet ou de type inattendu");
        }
        long patientId = identifiant(event.payload().get("patientId"));
        if (!dejaRecus.add(event.eventId())) {
            log.info("Evenement deja recu, ignore : eventId={}", event.eventId());
            return;
        }
        List<Long> aRevoir = programmeRepository.findByPatientIdOrderByDateDebutDesc(patientId).stream()
                .filter(p -> p.getStatut() == StatutProgramme.EN_PREPARATION || p.getStatut() == StatutProgramme.EN_COURS)
                .map(ProgrammeSportif::getId)
                .toList();
        log.info("Consultation terminee : consultation={} patient={} programmes a revoir par le coach={} eventId={}",
                event.aggregateId(), patientId, aRevoir, event.eventId());
    }

    /** Entier positif (JSON : Integer ou Long) ou texte numerique ; sinon le message est refuse. */
    private static long identifiant(Object valeur) {
        if ((valeur instanceof Integer || valeur instanceof Long) && ((Number) valeur).longValue() > 0) {
            return ((Number) valeur).longValue();
        }
        if (valeur instanceof String texte && texte.matches("\\d{1,18}") && Long.parseLong(texte) > 0) {
            return Long.parseLong(texte);
        }
        throw new AmqpRejectAndDontRequeueException("Identifiant absent ou invalide : patientId");
    }
}
