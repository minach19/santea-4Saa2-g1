package tn.esprit.pharmacyservice.config;

import org.springframework.amqp.core.*;
import org.springframework.amqp.support.converter.DefaultJacksonJavaTypeMapper;
import org.springframework.amqp.support.converter.JacksonJsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import tn.esprit.pharmacyservice.event.DomainEvent;
import tn.esprit.pharmacyservice.event.UserAccountEvent;

import java.util.Map;

@Configuration
public class RabbitConfig {

    // --- Événement publié : StockUpdated ---
    public static final String PHARMACY_EXCHANGE = "pharmacy.exchange";
    public static final String STOCK_UPDATED_KEY = "stock.updated";

    // --- Reservations : exchange commun santea.domain.events (format DomainEvent, routing key = type) ---
    public static final String DOMAIN_EXCHANGE = "santea.domain.events";
    /** Nom logique ecrit dans __TypeId__, le meme que les autres services. */
    public static final String TYPE_PARTAGE = "com.santea.shared.events.DomainEvent";
    public static final String RESERVATION_REQUESTED = "ReservationRequested";
    public static final String RESERVATION_CONFIRMED = "ReservationConfirmed";
    public static final String RESERVATION_REJECTED = "ReservationRejected";
    /** File de traitement des demandes de reservation (consommateur : Pharmacy). */
    public static final String RESERVATION_QUEUE = "santea.pharmacy.reservations";

    // --- Evenements consommes : User Service (compte suspendu / reactive / supprime) ---
    public static final String USER_EXCHANGE = "sante.exchange";
    public static final String USER_STATUS_CHANGED_KEY = "user.status.changed";
    public static final String USER_DELETED_KEY = "user.deleted";
    public static final String USER_EVENTS_QUEUE = "pharmacy.user.events";
    public static final String USER_EVENTS_DLQ = "pharmacy.user.events.dlq";
    public static final String USER_EVENTS_DLQ_KEY = "user.events.dead";

    // --- Dead Letter ---
    public static final String DEAD_LETTER_EXCHANGE = "pharmacy.dlx";
    public static final String RESERVATION_DLQ = "santea.pharmacy.reservations.dlq";
    public static final String RESERVATION_DLQ_KEY = "reservations.dead";

    @Bean
    public TopicExchange pharmacyExchange() {
        return new TopicExchange(PHARMACY_EXCHANGE);
    }

    // StockUpdated est consomme par Communication Service (file santea.communication) :
    // plus de file de demonstration ici, elle accumulait des messages jamais lus.

    @Bean
    public TopicExchange domainExchange() {
        return new TopicExchange(DOMAIN_EXCHANGE, true, false);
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
        return BindingBuilder.bind(reservationQueue()).to(domainExchange()).with(RESERVATION_REQUESTED);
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

    // Exchange TOPIC commun ou User Service publie user.* (meme declaration que User Service)
    @Bean
    public TopicExchange userExchange() {
        return new TopicExchange(USER_EXCHANGE, true, false);
    }

    @Bean
    public Queue userEventsQueue() {
        return QueueBuilder.durable(USER_EVENTS_QUEUE)
                .withArgument("x-dead-letter-exchange", DEAD_LETTER_EXCHANGE)
                .withArgument("x-dead-letter-routing-key", USER_EVENTS_DLQ_KEY)
                .build();
    }

    @Bean
    public Binding userStatusChangedBinding() {
        return BindingBuilder.bind(userEventsQueue()).to(userExchange()).with(USER_STATUS_CHANGED_KEY);
    }

    @Bean
    public Binding userDeletedBinding() {
        return BindingBuilder.bind(userEventsQueue()).to(userExchange()).with(USER_DELETED_KEY);
    }

    @Bean
    public Queue userEventsDlq() {
        return QueueBuilder.durable(USER_EVENTS_DLQ).build();
    }

    @Bean
    public Binding userEventsDlqBinding() {
        return BindingBuilder.bind(userEventsDlq()).to(deadLetterExchange()).with(USER_EVENTS_DLQ_KEY);
    }

    // Les messages sont envoyés et reçus en JSON
    @Bean
    public MessageConverter jsonMessageConverter() {
        JacksonJsonMessageConverter converter = new JacksonJsonMessageConverter();
        DefaultJacksonJavaTypeMapper typeMapper = new DefaultJacksonJavaTypeMapper();
        typeMapper.setTrustedPackages("tn.esprit.pharmacyservice.event");
        // Les evenements de User Service portent le type tn.esprit.sante.user.dto.UserEvent :
        // on les lit dans la copie locale UserAccountEvent (pas de dependance de code entre services)
        typeMapper.setIdClassMapping(Map.of(
                "tn.esprit.sante.user.dto.UserEvent", UserAccountEvent.class,
                TYPE_PARTAGE, DomainEvent.class));
        converter.setJavaTypeMapper(typeMapper);
        return converter;
    }
}