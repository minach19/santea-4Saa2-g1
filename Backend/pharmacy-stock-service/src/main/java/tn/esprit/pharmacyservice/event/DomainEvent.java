package tn.esprit.pharmacyservice.event;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/**
 * Format commun des evenements metier SANTEA (exchange santea.domain.events, routing key = eventType).
 * Le payload ne contient que des identifiants, quantites et statuts : jamais le nom d'un medicament.
 */
public record DomainEvent(UUID eventId, String eventType, Instant occurredAt, String aggregateId,
                          Map<String, Object> payload) {

    public static DomainEvent of(String eventType, String aggregateId, Map<String, Object> payload) {
        return new DomainEvent(UUID.randomUUID(), eventType, Instant.now(), aggregateId, payload);
    }
}
