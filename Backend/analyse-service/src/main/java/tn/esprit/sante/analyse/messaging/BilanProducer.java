package tn.esprit.sante.analyse.messaging;

import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Component;
import tn.esprit.sante.analyse.config.RabbitMQConfig;

/** Depose la demande de bilan dans RabbitMQ, ou elle reste stockee jusqu'a ce que le consommateur la lise. */
@Component
public class BilanProducer {

    private final RabbitTemplate rabbitTemplate;

    public BilanProducer(RabbitTemplate rabbitTemplate) { this.rabbitTemplate = rabbitTemplate; }

    /** @throws org.springframework.amqp.AmqpException RabbitMQ injoignable */
    public void demander(Long bilanId) {
        rabbitTemplate.convertAndSend(RabbitMQConfig.EXCHANGE, RabbitMQConfig.ROUTING_BILAN, new BilanDemande(bilanId));
    }
}
