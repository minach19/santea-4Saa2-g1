package org.example.coaching.messaging;

import lombok.extern.slf4j.Slf4j;
import org.example.coaching.config.RabbitMQConfig;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Recoit NutritionPlanCreated. Rien n'est enregistre : le plan se lit dans Nutrition
 * (GET /api/coaching/programmes/{id}/plans-nutritionnels).
 * Ne publie rien et n'appelle pas Nutrition : aucune boucle possible.
 */
@Slf4j
@Component
@ConditionalOnProperty(name = "coaching.rabbitmq.enabled", havingValue = "true")
public class NutritionEventConsumer {

    private static final int EVENEMENTS_RETENUS = 1000;

    /** Derniers eventId traites : RabbitMQ peut livrer deux fois le meme message (oublie au redemarrage). */
    private final Set<UUID> dejaRecus = Collections.synchronizedSet(Collections.newSetFromMap(
            new LinkedHashMap<>() {
                @Override
                protected boolean removeEldestEntry(Map.Entry<UUID, Boolean> plusAncien) {
                    return size() > EVENEMENTS_RETENUS;
                }
            }));

    /** Un message invalide est refuse sans etre relu : il part dans la DLQ. */
    @RabbitListener(queues = RabbitMQConfig.QUEUE_NUTRITION)
    public void recevoir(DomainEvent event) {
        if (event.eventId() == null || event.occurredAt() == null || event.aggregateId() == null
                || event.payload() == null || !RabbitMQConfig.PLAN_CREE.equals(event.eventType())) {
            throw new AmqpRejectAndDontRequeueException("Evenement incomplet ou de type inattendu");
        }
        long planId = identifiant(event.payload(), "planId");
        long patientId = identifiant(event.payload(), "patientId");
        if (!dejaRecus.add(event.eventId())) {
            log.info("Evenement deja recu, ignore : eventId={}", event.eventId());
            return;
        }
        log.info("Nouveau plan nutritionnel : plan={} patient={} eventId={}", planId, patientId, event.eventId());
    }

    /** Un petit nombre JSON arrive en Integer, un grand en Long ; decimal, texte ou absent : refuse. */
    private static long identifiant(Map<String, Object> payload, String nom) {
        Object valeur = payload.get(nom);
        if ((valeur instanceof Integer || valeur instanceof Long) && ((Number) valeur).longValue() > 0) {
            return ((Number) valeur).longValue();
        }
        throw new AmqpRejectAndDontRequeueException("Identifiant absent ou invalide : " + nom);
    }
}
