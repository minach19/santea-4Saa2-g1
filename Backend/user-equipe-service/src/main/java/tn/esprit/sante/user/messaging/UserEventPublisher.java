package tn.esprit.sante.user.messaging;

import tn.esprit.sante.user.dto.UserEvent;
import tn.esprit.sante.user.entities.User;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.UUID;

/** Communication ASYNCHRONE : publication des evenements metier de User Service. */
@Component
public class UserEventPublisher {

    private static final Logger log = LoggerFactory.getLogger(UserEventPublisher.class);

    private final RabbitTemplate rabbitTemplate;

    @Value("${sante.rabbit.exchange}")
    private String exchange;

    public UserEventPublisher(RabbitTemplate rabbitTemplate) {
        this.rabbitTemplate = rabbitTemplate;
    }

    /** user.created : Communication Service envoie un message de bienvenue. */
    public void userCreated(User u) { publier("user.created", "USER_CREATED", u); }

    /** user.status.changed : compte suspendu / reactive. */
    public void userStatusChanged(User u) { publier("user.status.changed", "USER_STATUS_CHANGED", u); }

    /** user.deleted : les autres services savent que l'id n'existe plus. */
    public void userDeleted(User u) { publier("user.deleted", "USER_DELETED", u); }

    private void publier(String routingKey, String type, User u) {
        UserEvent event = new UserEvent(
                UUID.randomUUID().toString(), type, u.getId(),
                u.getNom(), u.getPrenom(), u.getEmail(),
                u.getRole(), u.getStatut(), LocalDateTime.now());
        try {
            rabbitTemplate.convertAndSend(exchange, routingKey, event);
            log.info("Evenement publie [{}] userId={}", routingKey, u.getId());
        } catch (AmqpException e) {
            // RabbitMQ indisponible : l'operation sur l'utilisateur n'est pas annulee
            log.warn("Impossible de publier [{}] : RabbitMQ indisponible ({})", routingKey, e.getMessage());
        }
    }
}
