package tn.esprit.pharmacyservice.messaging;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Component;
import tn.esprit.pharmacyservice.config.RabbitConfig;
import tn.esprit.pharmacyservice.entity.Reservation;
import tn.esprit.pharmacyservice.event.DomainEvent;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;

/**
 * Publie les evenements de reservation sur santea.domain.events :
 * <ul>
 *   <li>ReservationRequested : consommateurs Pharmacy (reserve le stock) et Communication (previent les pharmaciens) ;</li>
 *   <li>ReservationConfirmed / ReservationRejected : consommateur Communication (previent le patient).</li>
 * </ul>
 * Une panne de RabbitMQ ne fait pas echouer la requete : l'evenement est journalise comme perdu.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ReservationEventPublisher {

    private final RabbitTemplate rabbitTemplate;

    /** @param pharmacienId pharmacien du stock, prevenu par le module notifications */
    public boolean demandee(Reservation r, String pharmacienId) {
        return publier(RabbitConfig.RESERVATION_REQUESTED, r, pharmacienId);
    }

    public boolean confirmee(Reservation r) {
        return publier(RabbitConfig.RESERVATION_CONFIRMED, r, null);
    }

    public boolean refusee(Reservation r) {
        return publier(RabbitConfig.RESERVATION_REJECTED, r, null);
    }

    private boolean publier(String type, Reservation r, String pharmacienId) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("reservationId", r.getId());
        payload.put("patientId", identifiant(r.getPatientId()));
        payload.put("pharmacienId", identifiant(pharmacienId));
        payload.put("produitId", r.getProduitId());
        payload.put("stockId", r.getStockId());
        payload.put("pharmacyId", r.getPharmacyId());
        payload.put("quantite", r.getQuantite());
        payload.put("statut", r.getStatut() == null ? null : r.getStatut().name());
        payload.put("motifRefus", r.getMotifRefus());
        payload.values().removeIf(Objects::isNull);
        DomainEvent event = DomainEvent.of(type, r.getId(), payload);
        try {
            rabbitTemplate.convertAndSend(RabbitConfig.DOMAIN_EXCHANGE, type, event);
            log.info("{} publie : reservation {} eventId={}", type, r.getId(), event.eventId());
            return true;
        } catch (AmqpException e) {
            log.error("{} perdu (RabbitMQ indisponible) : reservation {} ({})", type, r.getId(), e.getMessage());
            return false;
        }
    }

    /** Id User Service en nombre quand c'est possible (les autres services attendent un Long). */
    private static Object identifiant(String id) {
        if (id == null) return null;
        try {
            return Long.parseLong(id.trim());
        } catch (NumberFormatException e) {
            return id;
        }
    }
}
