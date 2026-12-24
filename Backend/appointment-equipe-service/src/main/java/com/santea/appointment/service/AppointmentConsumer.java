package com.santea.appointment.service;

import com.santea.appointment.config.RabbitMQConfig;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
public class AppointmentConsumer {

    @RabbitListener(queues = RabbitMQConfig.APPOINTMENT_QUEUE)
    public void recevoirMessage(String message) {
        System.out.println("Message reçu : " + message);
    }
}