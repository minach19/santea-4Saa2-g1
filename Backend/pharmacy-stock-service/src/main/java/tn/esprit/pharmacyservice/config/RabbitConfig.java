package tn.esprit.pharmacyservice.config;

import org.springframework.amqp.core.*;
import org.springframework.amqp.support.converter.JacksonJsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitConfig {

    // --- Événement publié : StockUpdated ---
    public static final String PHARMACY_EXCHANGE = "pharmacy.exchange";
    public static final String STOCK_UPDATED_KEY = "stock.updated";
    public static final String STOCK_UPDATED_QUEUE = "pharmacy.stock.updated.queue";

    // --- Événement consommé : ReservationRequested ---
    public static final String RESERVATION_EXCHANGE = "reservation.exchange";
    public static final String RESERVATION_KEY = "reservation.requested";
    public static final String RESERVATION_QUEUE = "pharmacy.reservation.requested.queue";

    // --- Dead Letter ---
    public static final String DEAD_LETTER_EXCHANGE = "pharmacy.dlx";
    public static final String RESERVATION_DLQ = "pharmacy.reservation.requested.dlq";
    public static final String RESERVATION_DLQ_KEY = "reservation.requested.dead";

    @Bean
    public TopicExchange pharmacyExchange() {
        return new TopicExchange(PHARMACY_EXCHANGE);
    }

    // File de démonstration pour voir les StockUpdated (le vrai consommateur,
    // par exemple Communication Service, déclarera sa propre file)
    @Bean
    public Queue stockUpdatedQueue() {
        return QueueBuilder.durable(STOCK_UPDATED_QUEUE).build();
    }

    @Bean
    public Binding stockUpdatedBinding() {
        return BindingBuilder.bind(stockUpdatedQueue()).to(pharmacyExchange()).with(STOCK_UPDATED_KEY);
    }

    @Bean
    public TopicExchange reservationExchange() {
        return new TopicExchange(RESERVATION_EXCHANGE);
    }

    @Bean
    public Queue reservationQueue() {
        return QueueBuilder.durable(RESERVATION_QUEUE)
                .withArgument("x-dead-letter-exchange", DEAD_LETTER_EXCHANGE)
                .withArgument("x-dead-letter-routing-key", RESERVATION_DLQ_KEY)
                .build();
    }

    @Bean
    public Binding reservationBinding() {
        return BindingBuilder.bind(reservationQueue()).to(reservationExchange()).with(RESERVATION_KEY);
    }

    @Bean
    public DirectExchange deadLetterExchange() {
        return new DirectExchange(DEAD_LETTER_EXCHANGE);
    }

    @Bean
    public Queue reservationDlq() {
        return QueueBuilder.durable(RESERVATION_DLQ).build();
    }

    @Bean
    public Binding reservationDlqBinding() {
        return BindingBuilder.bind(reservationDlq()).to(deadLetterExchange()).with(RESERVATION_DLQ_KEY);
    }

    // Les messages sont envoyés et reçus en JSON
    @Bean
    public MessageConverter jsonMessageConverter() {
        return new JacksonJsonMessageConverter();
    }
}