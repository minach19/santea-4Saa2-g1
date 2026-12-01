
package com.santea.nutrition.messaging;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.santea.nutrition.event.RendezVousCreatedEvent;

import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
public class RendezVousEventListener {

    private final ObjectMapper objectMapper;

    public RendezVousEventListener(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @RabbitListener(queues = "appointment.queue")
    public void recevoirRendezVous(String message) {

        try {
            RendezVousCreatedEvent event =
                    objectMapper.readValue(
                            message,
                            RendezVousCreatedEvent.class
                    );

            System.out.println("================================");
            System.out.println("NOUVEAU RENDEZ-VOUS RECU !");
            System.out.println("ID : " + event.rendezVousId());
            System.out.println("Patient : " + event.patientId());
            System.out.println("Médecin : " + event.doctorId());
            System.out.println("Date : " + event.dateRendezVous());
            System.out.println("Motif : " + event.motif());
            System.out.println("================================");

        } catch (Exception e) {
            throw new IllegalStateException(
                    "Erreur lors de la réception de l'événement RabbitMQ",
                    e
            );
        }
    }
}
