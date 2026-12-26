package org.example.coaching.messaging;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/**
 * Evenement echange par RabbitMQ entre les microservices SANTEA.
 * Meme JSON que com.santea.shared.events.DomainEvent (module common-events de l'equipe, en Spring Boot 3),
 * recopie ici car ce module n'est pas compatible avec Spring Boot 4.
 *
 * @param eventType   type de l'evenement, aussi utilise comme routing key
 * @param occurredAt  instant UTC, format ISO 8601
 * @param aggregateId id de l'objet concerne, sous forme de texte
 * @param payload     identifiants uniquement : jamais de donnees de sante (Notification recoit tout)
 */
public record DomainEvent(
        UUID eventId,
        String eventType,
        Instant occurredAt,
        String aggregateId,
        Map<String, Object> payload
) {

    public static DomainEvent of(String eventType, String aggregateId, Map<String, Object> payload) {
        return new DomainEvent(UUID.randomUUID(), eventType, Instant.now(), aggregateId, payload);
    }
}
