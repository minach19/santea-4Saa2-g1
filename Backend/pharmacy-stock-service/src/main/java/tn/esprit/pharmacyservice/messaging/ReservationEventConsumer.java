package tn.esprit.pharmacyservice.messaging;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import tn.esprit.pharmacyservice.config.RabbitConfig;
import tn.esprit.pharmacyservice.entity.ProcessedEvent;
import tn.esprit.pharmacyservice.event.ReservationRequestedEvent;
import tn.esprit.pharmacyservice.repository.ProcessedEventRepository;
import tn.esprit.pharmacyservice.repository.StockRepository;
import java.time.LocalDateTime;

@Slf4j
@Component
@RequiredArgsConstructor
public class ReservationEventConsumer {

    private final StockRepository stockRepository;
    private final ProcessedEventRepository processedEventRepository;

    @RabbitListener(queues = RabbitConfig.RESERVATION_QUEUE)
    public void onReservationRequested(ReservationRequestedEvent event) {

        // Message invalide : l'exception déclenche le retry, puis la DLQ
        if (event.getEventId() == null || event.getProduitId() == null || event.getPharmacyId() == null) {
            throw new IllegalArgumentException("Événement ReservationRequested invalide : " + event);
        }

        // Anti-doublon
        if (processedEventRepository.existsById(event.getEventId())) {
            log.warn("Événement {} déjà traité, ignoré", event.getEventId());
            return;
        }

        // Vérification seulement : on ne modifie PAS le stock automatiquement
        stockRepository.findByProduitIdAndPharmacyId(event.getProduitId(), event.getPharmacyId())
                .ifPresentOrElse(
                        stock -> {
                            if (stock.getQuantiteDisponible() >= event.getQuantite()) {
                                log.info("Réservation possible : produit {} pharmacie {} (dispo {}, demandé {})",
                                        event.getProduitId(), event.getPharmacyId(),
                                        stock.getQuantiteDisponible(), event.getQuantite());
                            } else {
                                log.warn("Stock insuffisant : produit {} pharmacie {} (dispo {}, demandé {})",
                                        event.getProduitId(), event.getPharmacyId(),
                                        stock.getQuantiteDisponible(), event.getQuantite());
                            }
                        },
                        () -> log.warn("Aucun stock pour produit {} dans la pharmacie {}",
                                event.getProduitId(), event.getPharmacyId())
                );

        processedEventRepository.save(new ProcessedEvent(event.getEventId(), LocalDateTime.now()));
    }
}