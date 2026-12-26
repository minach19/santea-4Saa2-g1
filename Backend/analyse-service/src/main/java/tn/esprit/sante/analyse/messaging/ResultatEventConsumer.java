package tn.esprit.sante.analyse.messaging;

import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import tn.esprit.sante.analyse.config.RabbitMQConfig;
import tn.esprit.sante.analyse.services.NotificationService;

/** Lit la file des resultats et previent le patient. Apres 3 echecs, le message part dans la DLQ. */
@Component
public class ResultatEventConsumer {

    private final NotificationService notificationService;

    public ResultatEventConsumer(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @RabbitListener(queues = RabbitMQConfig.QUEUE_RESULTAT)
    public void recevoir(ResultatEvent event) {
        notificationService.traiter(event);
    }
}
