package com.santea.nutrition.messaging;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

/** Previent le module notifications (plans nutritionnels) par RabbitMQ, une fois les donnees enregistrees. */
@Component
public class NotificationEventPublisher {

    private static final Logger log = LoggerFactory.getLogger(NotificationEventPublisher.class);

    private final RabbitTemplate rabbitTemplate;
    private final ObjectMapper objectMapper;

    public NotificationEventPublisher(RabbitTemplate rabbitTemplate, ObjectMapper objectMapper) {
        this.rabbitTemplate = rabbitTemplate;
        this.objectMapper = objectMapper;
    }

    /** Un echec n'annule jamais l'enregistrement du patient : la notification est seulement perdue. */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void publier(NotificationEvent event) {
        try {
            rabbitTemplate.convertAndSend(NotificationRabbitConfig.EXCHANGE,
                    "notification." + event.module().toLowerCase(), objectMapper.writeValueAsString(event));
        } catch (AmqpException | JsonProcessingException e) {
            log.warn("Notification {} non envoyee : {}", event.module(), e.getMessage());
        }
    }
}
