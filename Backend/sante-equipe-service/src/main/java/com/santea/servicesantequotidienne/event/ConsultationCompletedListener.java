
package com.santea.servicesantequotidienne.event;

import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
public class ConsultationCompletedListener {

    @RabbitListener(queues = "${app.rabbitmq.consultation-completed-queue}")
    public void recevoirConsultationTerminee(
            ConsultationCompletedEvent event) {

        System.out.println("==================================");
        System.out.println("Événement ConsultationCompleted reçu !");
        System.out.println("Consultation ID : " + event.consultationId());
        System.out.println("Rendez-vous ID : " + event.rendezVousId());
        System.out.println("Patient ID : " + event.patientId());
        System.out.println("Médecin ID : " + event.doctorId());
        System.out.println("Diagnostic : " + event.diagnostic());
        System.out.println("Recommandations : " + event.recommandations());
        System.out.println("Date : " + event.dateConsultation());
        System.out.println("==================================");
    }
}
