package tn.esprit.sante.analyse.messaging;

import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import tn.esprit.sante.analyse.config.RabbitMQConfig;
import tn.esprit.sante.analyse.services.BilanService;

/** Lit la file des demandes et calcule le bilan en arriere-plan. Apres 3 echecs, le message part dans la DLQ. */
@Component
public class BilanConsumer {

    private final BilanService bilanService;

    public BilanConsumer(BilanService bilanService) { this.bilanService = bilanService; }

    /** bilan.consumer.actif=false : les demandes s'accumulent dans la file (utile pour la montrer dans la console). */
    @RabbitListener(queues = RabbitMQConfig.QUEUE_BILAN, autoStartup = "${bilan.consumer.actif:true}")
    public void recevoir(BilanDemande demande) {
        bilanService.calculer(demande.bilanId());
    }
}
