package com.santea.appointment.controller;

import com.santea.appointment.service.AppointmentProducer;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/rabbitmq")
public class RabbitMQTestController {

    private final AppointmentProducer appointmentProducer;

    public RabbitMQTestController(AppointmentProducer appointmentProducer) {
        this.appointmentProducer = appointmentProducer;
    }

    @PostMapping("/send")
    public String envoyerMessage(@RequestParam String message) {

        appointmentProducer.envoyerMessage(message);

        return "Message envoyé avec succès : " + message;
    }
}