package tn.esprit.sante.user.messaging;

import tn.esprit.sante.user.entities.EvenementTraite;
import tn.esprit.sante.user.repositories.EvenementTraiteRepository;
import tn.esprit.sante.user.repositories.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.Map;

/**
 * Consomme consultation.completed (publie par Appointment Service).
 * Message attendu : { "eventId": "uuid", "patientId": 1, "doctorId": 2, ... }
 * Action metier : mettre a jour la derniere activite du patient et du medecin
 * (l'admin voit les comptes actifs / inactifs).
 * Idempotence : un eventId deja traite est ignore (pas de traitement en double).
 */
@Component
public class ConsultationCompletedConsumer {

    private static final Logger log = LoggerFactory.getLogger(ConsultationCompletedConsumer.class);

    private final UserRepository userRepository;
    private final EvenementTraiteRepository evenementTraiteRepository;

    public ConsultationCompletedConsumer(UserRepository userRepository,
                                         EvenementTraiteRepository evenementTraiteRepository) {
        this.userRepository = userRepository;
        this.evenementTraiteRepository = evenementTraiteRepository;
    }

    @RabbitListener(queues = "${sante.rabbit.queue}")
    public void recevoir(@Payload Map<String, Object> event) {
        Object eventId = event.get("eventId");
        if (eventId == null) {
            log.warn("consultation.completed ignore : pas d'eventId ({})", event);
            return;
        }
        if (evenementTraiteRepository.existsById(eventId.toString())) {
            log.info("Evenement {} deja traite : ignore (doublon)", eventId);
            return;
        }

        LocalDateTime maintenant = LocalDateTime.now();
        for (String cle : new String[]{"patientId", "doctorId"}) {
            Long id = enLong(event.get(cle));
            if (id == null) continue;
            userRepository.findById(id).ifPresentOrElse(u -> {
                u.setDerniereActivite(maintenant);
                userRepository.save(u);
            }, () -> log.warn("{}={} introuvable dans user_db", cle, id));
        }

        evenementTraiteRepository.save(
                new EvenementTraite(eventId.toString(), "consultation.completed", maintenant));
        log.info("consultation.completed traite : {}", event);
    }

    private Long enLong(Object v) {
        if (v instanceof Number n) return n.longValue();
        if (v instanceof String s && !s.isBlank()) {
            try { return Long.parseLong(s.trim()); } catch (NumberFormatException ignored) { }
        }
        return null;
    }
}
