package tn.esprit.sante.user.messaging;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.amqp.core.*;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * - Exchange TOPIC commun a toute l'equipe : sante.exchange
 * - User Service PUBLIE   : user.created, user.status.changed, user.deleted
 * - User Service CONSOMME : consultation.completed (publie par Appointment Service)
 * - File DURABLE : si le service tombe, les messages attendent et sont traites au redemarrage.
 */
@Configuration
public class RabbitConfig {

    @Value("${sante.rabbit.exchange}")
    private String exchangeName;

    @Value("${sante.rabbit.queue}")
    private String queueName;

    @Value("${sante.rabbit.consume.consultation-completed}")
    private String consultationCompletedKey;

    @Bean
    public TopicExchange santeExchange() {
        return new TopicExchange(exchangeName, true, false);
    }

    @Bean
    public Queue userQueue() {
        return QueueBuilder.durable(queueName).build();
    }

    @Bean
    public Binding consultationCompletedBinding(Queue userQueue, TopicExchange santeExchange) {
        return BindingBuilder.bind(userQueue).to(santeExchange).with(consultationCompletedKey);
    }

    /** Messages en JSON (dates au format ISO grace a l'ObjectMapper de Spring Boot). */
    @Bean
    public MessageConverter jsonMessageConverter(ObjectMapper objectMapper) {
        return new Jackson2JsonMessageConverter(objectMapper);
    }
}
