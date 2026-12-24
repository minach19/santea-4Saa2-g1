
package com.santea.appointment.messaging;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.santea.appointment.config.RabbitMQConfig;
import com.santea.appointment.event.RendezVousCreatedEvent;

import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Component;

@Component
public class RendezVousEventPublisher {

    private final RabbitTemplate rabbitTemplate;
    private final ObjectMapper objectMapper;

    public RendezVousEventPublisher(
            RabbitTemplate rabbitTemplate,
            ObjectMapper objectMapper) {
        this.rabbitTemplate = rabbitTemplate;
        this.objectMapper = objectMapper;
    }

    public void publierRendezVousCree(
            RendezVousCreatedEvent event) {

        try {
            String message = objectMapper.writeValueAsString(event);

            rabbitTemplate.convertAndSend(
                    RabbitMQConfig.APPOINTMENT_EXCHANGE,
                    RabbitMQConfig.APPOINTMENT_ROUTING_KEY,
                    message
            );

            System.out.println(
                    "Evenement rendez-vous publie : " + message
            );

        } catch (JsonProcessingException e) {
            throw new IllegalStateException(
                    "Erreur lors de la conversion de l'evenement JSON", e
            );
        }
    }
}
