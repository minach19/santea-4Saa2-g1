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
    public void calculateImc(String journeeSanteId) {
        journeeSanteService.calculerImcPourJournee(Long.parseLong(journeeSanteId));
    }
}
