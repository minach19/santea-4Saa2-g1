package tn.esprit.pharmacyservice.messaging;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import tn.esprit.pharmacyservice.config.RabbitConfig;
import tn.esprit.pharmacyservice.entity.ProcessedEvent;
import tn.esprit.pharmacyservice.event.UserAccountEvent;
import tn.esprit.pharmacyservice.entity.StockPharmacie;
import tn.esprit.pharmacyservice.repository.ProcessedEventRepository;
import tn.esprit.pharmacyservice.repository.StockRepository;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Consomme les evenements de User Service (exchange sante.exchange) :
 * <ul>
 *   <li>user.status.changed : compte SUSPENDU -> stocks du pharmacien retires de la vente ;
 *       compte ACTIF -> stocks remis en vente ;</li>
 *   <li>user.deleted : stocks du pharmacien retires de la vente.</li>
 * </ul>
 * Message : UserEvent {eventId, type, userId, nom, prenom, email, role, statut, date}.
 * Anti-doublon par eventId (collection processed_events). Message invalide : rejete vers la DLQ
 * sans retry (JSON illisible : rejete par le convertisseur) ; erreur technique (MongoDB) : 3 essais puis DLQ.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class UserAccountEventConsumer {

    private final StockRepository stockRepository;
    private final ProcessedEventRepository processedEventRepository;

    @RabbitListener(queues = RabbitConfig.USER_EVENTS_QUEUE)
    public void onUserEvent(UserAccountEvent event) {
        if (event == null || event.getEventId() == null || event.getType() == null || event.getUserId() == null) {
            throw new AmqpRejectAndDontRequeueException("Evenement utilisateur invalide : " + event);
        }
        if (processedEventRepository.existsById(event.getEventId())) {
            log.warn("Evenement {} deja traite, ignore", event.getEventId());
            return;
        }

        if ("PHARMACIEN".equalsIgnoreCase(event.getRole())) {
            boolean suspendre = "USER_DELETED".equals(event.getType())
                    || "SUSPENDU".equalsIgnoreCase(event.getStatut());
            appliquer(String.valueOf(event.getUserId()), suspendre, event.getType());
        }
        processedEventRepository.save(new ProcessedEvent(event.getEventId(), LocalDateTime.now()));
    }

    private void appliquer(String pharmacienId, boolean suspendre, String type) {
        List<StockPharmacie> stocks = stockRepository.findByPharmacienId(pharmacienId);
        List<StockPharmacie> modifies = stocks.stream().filter(s -> s.isSuspendu() != suspendre).toList();
        modifies.forEach(s -> {
            s.setSuspendu(suspendre);
            s.setDateMiseAJour(LocalDateTime.now());
        });
        stockRepository.saveAll(modifies);
        log.info("{} : {} stock(s) du pharmacien {} {}", type, modifies.size(), pharmacienId,
                suspendre ? "retire(s) de la vente" : "remis en vente");
    }

}
