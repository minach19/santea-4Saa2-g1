
package com.santea.appointment.service;

import com.santea.appointment.config.RabbitMQConfig;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Service;

@Service
public class AppointmentProducer {

    private final RabbitTemplate rabbitTemplate;

    public AppointmentProducer(RabbitTemplate rabbitTemplate) {
        this.rabbitTemplate = rabbitTemplate;
    }

    public void envoyerMessage(String message) {
        rabbitTemplate.convertAndSend(
                RabbitMQConfig.APPOINTMENT_QUEUE,
                message
        );
    }
}
