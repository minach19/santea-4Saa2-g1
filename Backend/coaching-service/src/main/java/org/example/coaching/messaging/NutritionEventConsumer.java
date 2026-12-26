package org.example.coaching.messaging;

import org.example.coaching.exception.NutritionServiceIndisponibleException;
import org.example.coaching.service.AdaptationRegimeService;
import org.springframework.beans.factory.annotation.Autowired;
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
 * Recoit NutritionPlanCreated et NutritionPlanUpdated : Coaching lit alors le regime dans Nutrition
 * (OpenFeign), adapte les programmes du patient selon l'objectif nutritionnel et repond par email
 * au nutritionniste (AdaptationRegimeService). Ne publie rien : aucune boucle possible.
 */
@Slf4j
@Component
@ConditionalOnProperty(name = "coaching.rabbitmq.enabled", havingValue = "true")
public class NutritionEventConsumer {

    private static final int EVENEMENTS_RETENUS = 1000;

    /** Derniers eventId traites : RabbitMQ peut livrer deux fois le meme message (oublie au redemarrage). */
    /** Absent dans les tests du seul consommateur : le message est alors seulement journalise. */
    @Autowired(required = false)
    private AdaptationRegimeService adaptationRegime;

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
                || event.payload() == null || !(RabbitMQConfig.PLAN_CREE.equals(event.eventType())
                || RabbitMQConfig.PLAN_MODIFIE.equals(event.eventType()))) {
            throw new AmqpRejectAndDontRequeueException("Evenement incomplet ou de type inattendu");
        }
        long planId = identifiant(event.payload(), "planId");
        long patientId = identifiant(event.payload(), "patientId");
        if (!dejaRecus.add(event.eventId())) {
            log.info("Evenement deja recu, ignore : eventId={}", event.eventId());
            return;
        }
        boolean modification = RabbitMQConfig.PLAN_MODIFIE.equals(event.eventType());
        log.info("{} : plan={} patient={} eventId={}",
                modification ? "Plan nutritionnel modifie" : "Nouveau plan nutritionnel", planId, patientId, event.eventId());
        if (adaptationRegime == null) {
            return;
        }
        try {
            int adaptes = adaptationRegime.adapterAuPlan(planId, patientId, modification
                    ? AdaptationRegimeService.Origine.PLAN_MODIFIE : AdaptationRegimeService.Origine.PLAN_CREE);
            log.info("Regime du plan {} pris en compte : {} programme(s) adapte(s)", planId, adaptes);
        } catch (NutritionServiceIndisponibleException e) {
            // Nutrition injoignable : message refuse (DLQ), visible dans la console RabbitMQ
            throw new AmqpRejectAndDontRequeueException("Nutrition Service injoignable pour le plan " + planId, e);
        }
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
