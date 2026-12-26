package com.santea.appointment.config;

import org.springframework.amqp.core.DirectExchange;
import org.springframework.amqp.core.Queue;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitMQConfig {

    public static final String APPOINTMENT_QUEUE =
            "appointment.queue";

    // Exchange commun avec le service de rendez-vous de l'equipe : le module notifications y ecoute ces evenements
    public static final String APPOINTMENT_EXCHANGE = "appointment.exchange";
    public static final String CREATED_ROUTING_KEY = "appointment.created";
    public static final String CONFIRMED_ROUTING_KEY = "appointment.confirmed";
    public static final String CANCELLED_ROUTING_KEY = "appointment.cancelled";
    public static final String EMAIL_ROUTING_KEY = "appointment.confirmed.email";

    @Bean
    public DirectExchange appointmentExchange() {
        return new DirectExchange(APPOINTMENT_EXCHANGE);
    }

    @Bean
    public Queue appointmentQueue() {
        return new Queue(APPOINTMENT_QUEUE, true);
    }
}