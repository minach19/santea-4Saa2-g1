package com.santea.nutrition.bilan;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.stereotype.Component;

/** Recoit les calories et le poids de la sante quotidienne. Un message en erreur est abandonne : le suivant porte tout. */
@Component
public class MesuresConsumer {

    public static final String QUEUE = "nutrition.mesures.queue";
    private static final Logger log = LoggerFactory.getLogger(MesuresConsumer.class);

    private final BilanService bilans;
    private final ObjectMapper objectMapper;

    public MesuresConsumer(BilanService bilans, ObjectMapper objectMapper) {
        this.bilans = bilans;
        this.objectMapper = objectMapper;
    }

    @RabbitListener(queues = QUEUE)
    public void recevoir(String json) {
        try {
            bilans.recevoir(objectMapper.readValue(json, MesuresRecues.class));
        } catch (Exception e) {
            log.error("Mesures nutritionnelles ignorees", e);
        }
    }

    @Configuration
    static class File {
        @Bean
        TopicExchange evenementsDuDomaine() { return new TopicExchange("santea.domain.events", true, false); }

        @Bean
        Queue mesuresQueue() { return QueueBuilder.durable(QUEUE).build(); }

        @Bean
        Binding mesuresBinding(Queue mesuresQueue, TopicExchange evenementsDuDomaine) {
            return BindingBuilder.bind(mesuresQueue).to(evenementsDuDomaine).with("MesuresNutritionMisesAJour");
        }
    }
}
