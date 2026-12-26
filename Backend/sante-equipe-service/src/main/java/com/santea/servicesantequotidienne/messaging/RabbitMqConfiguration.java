
package com.santea.servicesantequotidienne.messaging;

import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.rabbit.annotation.EnableRabbit;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableRabbit
public class RabbitMqConfiguration {

    // Queue pour le calcul IMC
    @Bean
    public Queue imcCalculationQueue(
            @Value("${app.rabbitmq.imc-queue}") String queueName) {

        return QueueBuilder.durable(queueName).build();
    }

    // Queue pour les consultations terminées
    @Bean
    public Queue consultationCompletedQueue(
            @Value("${app.rabbitmq.consultation-completed-queue}")
            String queueName) {

        return QueueBuilder.durable(queueName).build();
    }
}
