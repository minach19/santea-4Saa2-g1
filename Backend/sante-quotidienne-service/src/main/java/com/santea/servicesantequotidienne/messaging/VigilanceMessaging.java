package com.santea.servicesantequotidienne.messaging;

import com.santea.servicesantequotidienne.vigilance.VigilanceService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/** Calcul du score en arriere-plan : le patient n'attend pas, et un echec n'annule jamais sa saisie. */
@Component
public class VigilanceMessaging {

    public static final String QUEUE = "santea.vigilance.calcul";
    private static final Logger log = LoggerFactory.getLogger(VigilanceMessaging.class);

    private final RabbitTemplate rabbitTemplate;
    private final VigilanceService vigilance;
    private final MesuresNutritionPublisher nutrition;

    public VigilanceMessaging(RabbitTemplate rabbitTemplate, VigilanceService vigilance, MesuresNutritionPublisher nutrition) {
        this.rabbitTemplate = rabbitTemplate;
        this.vigilance = vigilance;
        this.nutrition = nutrition;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void demander(VigilanceDemandee event) {
        try {
            rabbitTemplate.convertAndSend(QUEUE, event.userId().toString());
        } catch (AmqpException e) {
            log.warn("Calcul de vigilance non demande : {}", e.getMessage());
        }
    }

    /** En cas d'erreur, le message est abandonne : la prochaine saisie relance le calcul. */
    @RabbitListener(queues = QUEUE)
    public void calculer(String userId) {
        try {
            vigilance.evaluer(Long.valueOf(userId));
        } catch (RuntimeException e) {
            log.error("Calcul de vigilance impossible", e);
        }
        try {
            nutrition.publier(Long.valueOf(userId));
        } catch (RuntimeException e) {
            log.error("Mesures non envoyees au module nutrition", e);
        }
    }

    @Configuration
    static class File {
        @Bean
        Queue vigilanceQueue() { return QueueBuilder.durable(QUEUE).build(); }
    }
}
