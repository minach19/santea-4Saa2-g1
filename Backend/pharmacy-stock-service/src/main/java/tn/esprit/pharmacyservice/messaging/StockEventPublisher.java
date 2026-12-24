package tn.esprit.pharmacyservice.messaging;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Component;
import tn.esprit.pharmacyservice.config.RabbitConfig;
import tn.esprit.pharmacyservice.entity.StockPharmacie;
import tn.esprit.pharmacyservice.event.StockUpdatedEvent;
import java.time.LocalDateTime;
import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
public class StockEventPublisher {

    private final RabbitTemplate rabbitTemplate;
    private final StockEventPublisher eventPublisher;
    public void publishStockUpdated(StockPharmacie s) {
        StockUpdatedEvent event = StockUpdatedEvent.builder()
                .eventId(UUID.randomUUID().toString())
                .produitId(s.getProduitId())
                .pharmacyId(s.getPharmacyId())
                .quantite(s.getQuantiteDisponible())
                .prixVente(s.getPrixVente())
                .statut(s.getStatutDisponibilite().name())
                .occurredAt(LocalDateTime.now())
                .build();
        try {
            rabbitTemplate.convertAndSend(RabbitConfig.PHARMACY_EXCHANGE,
                    RabbitConfig.STOCK_UPDATED_KEY, event);
            log.info("StockUpdated publié : {}", event);
        } catch (AmqpException e) {
            // Une panne de RabbitMQ ne doit pas empêcher la mise à jour du stock
            log.error("Échec de publication de StockUpdated : {}", e.getMessage());
        }
    }
}