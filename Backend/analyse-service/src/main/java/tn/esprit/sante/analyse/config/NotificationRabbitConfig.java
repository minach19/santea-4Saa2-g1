package tn.esprit.sante.analyse.config;

import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Declarables;
import org.springframework.amqp.core.DirectExchange;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Duration;

/**
 * Files par lesquelles les autres modules previennent le patient :
 * - notification.exchange : sante quotidienne, symptomes, nutrition et coaching ;
 * - santea.domain.events : reservations demandees, confirmees ou refusees, publiees par la pharmacie ;
 * - appointment.exchange : exchange deja utilise par les rendez-vous, sur lequel on ajoute seulement nos files.
 */
@Configuration
public class NotificationRabbitConfig {

    public static final String EXCHANGE = "notification.exchange";
    public static final String EXCHANGE_RDV = "appointment.exchange";
    public static final String EXCHANGE_DOMAINE = "santea.domain.events";
    public static final String QUEUE = "notification.queue";
    public static final String QUEUE_RDV = "notification.rendezvous.queue";
    public static final String QUEUE_PHARMACIE = "notification.pharmacie.queue";
    public static final String QUEUE_EMAIL = "notification.email.queue";
    /** Messages refuses 3 fois, gardes 7 jours. */
    public static final String DLQ = "notification.dlq";

    public static final String RESERVATION_DEMANDEE = "ReservationRequested";
    public static final String RESERVATION_CONFIRMEE = "ReservationConfirmed";
    public static final String RESERVATION_REFUSEE = "ReservationRejected";
    public static final String RDV_CREE = "appointment.created";
    public static final String RDV_CONFIRME = "appointment.confirmed";
    public static final String RDV_ANNULE = "appointment.cancelled";
    public static final String RDV_EMAIL = "appointment.confirmed.email";

    @Bean
    public Declarables notificationDeclarables() {
        TopicExchange exchange = new TopicExchange(EXCHANGE, true, false);
        DirectExchange rdv = new DirectExchange(EXCHANGE_RDV, true, false);
        TopicExchange domaine = new TopicExchange(EXCHANGE_DOMAINE, true, false);
        Queue queue = file(QUEUE);
        Queue queuePharmacie = file(QUEUE_PHARMACIE);
        Queue queueRdv = file(QUEUE_RDV);
        Queue queueEmail = file(QUEUE_EMAIL);
        Queue dlq = QueueBuilder.durable(DLQ).ttl((int) Duration.ofDays(7).toMillis()).build();
        return new Declarables(exchange, rdv, domaine, queue, queuePharmacie, queueRdv, queueEmail, dlq,
                BindingBuilder.bind(queue).to(exchange).with("notification.#"),
                BindingBuilder.bind(queuePharmacie).to(domaine).with(RESERVATION_DEMANDEE),
                BindingBuilder.bind(queuePharmacie).to(domaine).with(RESERVATION_CONFIRMEE),
                BindingBuilder.bind(queuePharmacie).to(domaine).with(RESERVATION_REFUSEE),
                BindingBuilder.bind(queueRdv).to(rdv).with(RDV_CREE),
                BindingBuilder.bind(queueRdv).to(rdv).with(RDV_CONFIRME),
                BindingBuilder.bind(queueRdv).to(rdv).with(RDV_ANNULE),
                BindingBuilder.bind(queueEmail).to(rdv).with(RDV_EMAIL));
    }

    private static Queue file(String nom) {
        return QueueBuilder.durable(nom).deadLetterExchange("").deadLetterRoutingKey(DLQ).build();
    }
}
