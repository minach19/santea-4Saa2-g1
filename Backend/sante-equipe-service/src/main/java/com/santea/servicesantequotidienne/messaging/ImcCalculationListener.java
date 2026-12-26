
package com.santea.servicesantequotidienne.messaging;

import com.santea.servicesantequotidienne.service.JourneeSanteService;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
public class ImcCalculationListener {

    private final JourneeSanteService journeeSanteService;

    public ImcCalculationListener(JourneeSanteService journeeSanteService) {
        this.journeeSanteService = journeeSanteService;
    }

    @RabbitListener(queues = "${app.rabbitmq.imc-queue}")
    public void recevoirDemandeCalculImc(String journeeSanteId) {

        System.out.println(
                "Message RabbitMQ reçu : calcul de l'IMC pour la journée "
                        + journeeSanteId
        );

        try {
            Long id = Long.parseLong(journeeSanteId);

            journeeSanteService.calculerImcPourJournee(id);

            System.out.println(
                    "Calcul IMC terminé pour la journée " + id
            );

        } catch (Exception e) {
            System.err.println(
                    "Erreur lors du calcul IMC : " + e.getMessage()
            );
            throw e;
        }
    }
}
