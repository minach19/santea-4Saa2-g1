package tn.esprit.sante.analyse.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Communication asynchrone : exchange, file des resultats et file des messages en echec (DLQ). */
@Configuration
public class RabbitMQConfig {

    public static final String EXCHANGE = "analyse.exchange";
    public static final String QUEUE_RESULTAT = "analyse.resultat.queue";
    public static final String DLQ_RESULTAT = "analyse.resultat.dlq";
    /** Demandes de bilan : traitement asynchrone propre a analyse-service. */
    public static final String QUEUE_BILAN = "analyse.bilan.queue";
    public static final String DLQ_BILAN = "analyse.bilan.dlq";
    public static final String ROUTING_BILAN = "analyse.bilan.demande";
    /** analyse.resultat.cree, analyse.resultat.modifie */
    public static final String ROUTING_RESULTAT = "analyse.resultat.*";

    @Bean
    public TopicExchange analyseExchange() {
        return new TopicExchange(EXCHANGE, true, false);
    }

    @Bean
    public Queue resultatQueue() {
        return QueueBuilder.durable(QUEUE_RESULTAT).deadLetterExchange("").deadLetterRoutingKey(DLQ_RESULTAT).build();
    }

    @Bean
    public Queue resultatDlq() {
        return QueueBuilder.durable(DLQ_RESULTAT).build();
    }

    @Bean
    public Binding resultatBinding(@Qualifier("resultatQueue") Queue queue, TopicExchange analyseExchange) {
        return BindingBuilder.bind(queue).to(analyseExchange).with(ROUTING_RESULTAT);
    }

    @Bean
    public Queue bilanQueue() {
        return QueueBuilder.durable(QUEUE_BILAN).deadLetterExchange("").deadLetterRoutingKey(DLQ_BILAN).build();
    }

    @Bean
    public Queue bilanDlq() {
        return QueueBuilder.durable(DLQ_BILAN).build();
    }

    @Bean
    public Binding bilanBinding(@Qualifier("bilanQueue") Queue queue, TopicExchange analyseExchange) {
        return BindingBuilder.bind(queue).to(analyseExchange).with(ROUTING_BILAN);
    }

    @Bean
    public MessageConverter rabbitMessageConverter(ObjectMapper objectMapper) {
        return new Jackson2JsonMessageConverter(objectMapper, "tn.esprit.sante.analyse.messaging");
    }
}
