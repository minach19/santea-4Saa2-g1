package tn.esprit.sante.analyse.messaging;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/** Reservation demandee, confirmee ou refusee, publiee par la pharmacie (format commun DomainEvent). Champs utiles seulement. */
@JsonIgnoreProperties(ignoreUnknown = true)
public record ReservationEvent(String eventId, String eventType, String aggregateId, Payload payload) {

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Payload(String patientId, String pharmacienId, String pharmacyId, int quantite, String motifRefus) { }
}
