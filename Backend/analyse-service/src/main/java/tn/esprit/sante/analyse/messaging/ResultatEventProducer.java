package tn.esprit.sante.analyse.messaging;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import tn.esprit.sante.analyse.config.RabbitMQConfig;
import tn.esprit.sante.analyse.services.NotificationService;

/** Envoi asynchrone vers RabbitMQ : la methode rend la main tout de suite, l'envoi se fait dans un autre thread. */
@Component
public class ResultatEventProducer {

    private static final Logger log = LoggerFactory.getLogger(ResultatEventProducer.class);

    private final RabbitTemplate rabbitTemplate;
    private final NotificationService notificationService;

    public ResultatEventProducer(RabbitTemplate rabbitTemplate, NotificationService notificationService) {
        this.rabbitTemplate = rabbitTemplate;
        this.notificationService = notificationService;
    }

    @Async("evenementExecutor")
    public void publier(ResultatEvent event) {
        try {
            rabbitTemplate.convertAndSend(RabbitMQConfig.EXCHANGE, event.type().routingKey(), event);
            log.info("Evenement {} publie pour le resultat {}", event.type(), event.resultatId());
        } catch (AmqpException e) {
            // RabbitMQ arrete : le patient est quand meme prevenu, sans passer par la file.
            log.warn("RabbitMQ injoignable, traitement direct du resultat {} : {}", event.resultatId(), e.getMessage());
            notificationService.traiter(event);
        }
    }
}
