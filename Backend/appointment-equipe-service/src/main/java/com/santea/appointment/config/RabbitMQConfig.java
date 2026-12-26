
package com.santea.appointment.config;

import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.DirectExchange;
import org.springframework.amqp.core.Queue;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitMQConfig {

    // Exchange commun
    public static final String APPOINTMENT_EXCHANGE = "appointment.exchange";

    // Rendez-vous créé
    public static final String APPOINTMENT_QUEUE = "appointment.queue";
    public static final String APPOINTMENT_ROUTING_KEY = "appointment.created";

    // Rendez-vous confirmé
    public static final String CONFIRMED_QUEUE = "appointment.confirmed.queue";
    public static final String CONFIRMED_ROUTING_KEY = "appointment.confirmed";

    // Rendez-vous annulé et e-mail de confirmation : lus par le module notifications
    public static final String CANCELLED_ROUTING_KEY = "appointment.cancelled";
    public static final String EMAIL_ROUTING_KEY = "appointment.confirmed.email";

    // Consultation terminée
    public static final String CONSULTATION_COMPLETED_QUEUE =
            "consultation.completed.queue";

    public static final String CONSULTATION_COMPLETED_ROUTING_KEY =
            "consultation.completed";

    @Bean
    public DirectExchange appointmentExchange() {
        return new DirectExchange(APPOINTMENT_EXCHANGE);
    }

    // Queue rendez-vous créé
    @Bean
    public Queue appointmentQueue() {
        return new Queue(APPOINTMENT_QUEUE, true);
    }

    @Bean
    public Binding appointmentBinding(
            Queue appointmentQueue,
            DirectExchange appointmentExchange) {

        return BindingBuilder.bind(appointmentQueue)
                .to(appointmentExchange)
                .with(APPOINTMENT_ROUTING_KEY);
    }

    // Queue rendez-vous confirmé
    @Bean
    public Queue confirmedQueue() {
        return new Queue(CONFIRMED_QUEUE, true);
    }

    @Bean
    public Binding confirmedBinding(
            Queue confirmedQueue,
            DirectExchange appointmentExchange) {

        return BindingBuilder.bind(confirmedQueue)
                .to(appointmentExchange)
                .with(CONFIRMED_ROUTING_KEY);
    }

    // Queue consultation terminée
    @Bean
    public Queue consultationCompletedQueue() {
        return new Queue(CONSULTATION_COMPLETED_QUEUE, true);
    }

    @Bean
    public Binding consultationCompletedBinding(
            Queue consultationCompletedQueue,
            DirectExchange appointmentExchange) {

        return BindingBuilder.bind(consultationCompletedQueue)
                .to(appointmentExchange)
                .with(CONSULTATION_COMPLETED_ROUTING_KEY);
    }
}
