
package com.santea.appointment.event;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.santea.appointment.config.RabbitMQConfig;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Component;

@Component
public class ConsultationEventPublisher {

    private final RabbitTemplate rabbitTemplate;
    private final ObjectMapper objectMapper;

    public ConsultationEventPublisher(
            RabbitTemplate rabbitTemplate,
            ObjectMapper objectMapper) {
        this.rabbitTemplate = rabbitTemplate;
        this.objectMapper = objectMapper;
    }

    public void publierConsultationTerminee(
            ConsultationCompletedEvent event) {

        try {
            String message = objectMapper.writeValueAsString(event);

            rabbitTemplate.convertAndSend(
                    RabbitMQConfig.APPOINTMENT_EXCHANGE,
                    RabbitMQConfig.CONSULTATION_COMPLETED_ROUTING_KEY,
                    message
            );

            System.out.println(
                    "Événement ConsultationCompleted envoyé à RabbitMQ"
            );

        } catch (JsonProcessingException e) {
            throw new IllegalStateException(
                    "Erreur lors de la conversion de l'événement en JSON", e
            );
        }
    }
}
