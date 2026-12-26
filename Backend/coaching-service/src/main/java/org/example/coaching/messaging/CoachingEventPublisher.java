package org.example.coaching.messaging;

import lombok.extern.slf4j.Slf4j;
import org.example.coaching.config.RabbitMQConfig;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.task.TaskExecutor;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.Map;
import java.util.concurrent.TimeUnit;

/**
 * Publie CoachingProgramCreated une fois le programme reellement enregistre.
 * L'envoi se fait dans un autre thread : ni la reponse HTTP ni la connexion MySQL n'attendent RabbitMQ.
 * Limite assumee (pas d'outbox, donc pas de troisieme table) : si RabbitMQ reste indisponible apres les
 * nouveaux essais, si la file est pleine ou si Coaching s'arrete, l'evenement est perdu ; le programme, non.
 */
@Slf4j
@Component
@ConditionalOnProperty(name = "coaching.rabbitmq.enabled", havingValue = "true")
public class CoachingEventPublisher {

    private static final long CONFIRMATION_SECONDES = 5;

    private final RabbitTemplate rabbitTemplate;
    private final TaskExecutor executor;

    public CoachingEventPublisher(RabbitTemplate rabbitTemplate,
                                  @Qualifier("rabbitEnvoiExecutor") TaskExecutor executor) {
        this.rabbitTemplate = rabbitTemplate;
        this.executor = executor;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void programmeCree(ProgrammeCree programme) {
        DomainEvent event = DomainEvent.of(RabbitMQConfig.PROGRAMME_CREE, programme.programmeId().toString(), Map.of(
                "programmeId", programme.programmeId(),
                "patientId", programme.patientId(),
                "coachId", programme.coachId()));
        try {
            executor.execute(() -> envoyer(event));
        } catch (TaskRejectedException e) {
            log.error("Evenement perdu, trop d'envois en attente : {} eventId={} programme={}",
                    event.eventType(), event.eventId(), event.aggregateId());
        }
    }

    private void envoyer(DomainEvent event) {
        try {
            CorrelationData suivi = new CorrelationData(event.eventId().toString());
            rabbitTemplate.convertAndSend(RabbitMQConfig.EXCHANGE, event.eventType(), event, suivi);
            CorrelationData.Confirm reponse = suivi.getFuture().get(CONFIRMATION_SECONDES, TimeUnit.SECONDS);
            if (!reponse.ack()) {
                log.error("Evenement refuse par RabbitMQ : {} eventId={}", event.eventType(), event.eventId());
            } else if (suivi.getReturned() != null) {
                log.warn("Evenement perdu, aucune queue ne l'attend : {} eventId={}",
                        event.eventType(), event.eventId());
            } else {
                log.info("Evenement publie : {} eventId={} programme={}",
                        event.eventType(), event.eventId(), event.aggregateId());
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (Exception e) {
            // RabbitMQ arrete, trop lent, identifiants refuses... : le programme reste enregistre
            log.error("Evenement non confirme par RabbitMQ : {} eventId={} programme={} ({})",
                    event.eventType(), event.eventId(), event.aggregateId(), e.getClass().getSimpleName());
        }
    }
}
