package tn.esprit.pharmacyservice.messaging;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import tn.esprit.pharmacyservice.config.RabbitConfig;
import tn.esprit.pharmacyservice.entity.ProcessedEvent;
import tn.esprit.pharmacyservice.event.DomainEvent;
import tn.esprit.pharmacyservice.repository.ProcessedEventRepository;
import tn.esprit.pharmacyservice.service.ReservationService;

import java.time.LocalDateTime;

/**
 * Consomme ReservationRequested (file santea.pharmacy.reservations + DLQ) : reserve le stock.
 * Anti-doublon par eventId (processed_events) ; message invalide -> DLQ directement ;
 * erreur technique (MongoDB) -> 3 essais puis DLQ.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ReservationEventConsumer {

    private final ReservationService reservationService;
    private final ProcessedEventRepository processedEventRepository;

    @RabbitListener(queues = RabbitConfig.RESERVATION_QUEUE)
    public void onReservationRequested(DomainEvent event) {
        if (event == null || event.eventId() == null || event.aggregateId() == null
                || !RabbitConfig.RESERVATION_REQUESTED.equals(event.eventType())) {
            throw new AmqpRejectAndDontRequeueException("ReservationRequested invalide : " + event);
        }
        String eventId = event.eventId().toString();
        if (processedEventRepository.existsById(eventId)) {
            log.warn("Evenement {} deja traite, ignore", eventId);
            return;
        }
        reservationService.traiterDemande(event.aggregateId());
        processedEventRepository.save(new ProcessedEvent(eventId, LocalDateTime.now()));
    }
}
