package org.example.coaching.messaging;

import org.example.coaching.config.RabbitMQConfig;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.springframework.amqp.AmqpConnectException;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.core.ReturnedMessage;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.core.task.SyncTaskExecutor;
import org.springframework.core.task.TaskExecutor;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;
import org.springframework.transaction.TransactionSystemException;
import org.springframework.transaction.annotation.EnableTransactionManagement;
import org.springframework.transaction.support.TransactionTemplate;

import java.net.ConnectException;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

/** Publication de CoachingProgramCreated : RabbitTemplate simule, transactions sans base. */
@ExtendWith(OutputCaptureExtension.class)
@SpringJUnitConfig(CoachingEventPublisherTest.Config.class)
@TestPropertySource(properties = "coaching.rabbitmq.enabled=true")
class CoachingEventPublisherTest {

    private static final ProgrammeCree PROGRAMME = new ProgrammeCree(66L, 7L, 4L);

    @Configuration
    @EnableTransactionManagement
    @Import(CoachingEventPublisher.class)
    static class Config {
        @Bean
        RabbitTemplate rabbitTemplate() {
            return mock(RabbitTemplate.class);
        }

        @Bean
        TaskExecutor rabbitEnvoiExecutor() {
            return new SyncTaskExecutor();
        }

        @Bean
        TransactionFactice transactionManager() {
            return new TransactionFactice();
        }
    }

    @Autowired
    private RabbitTemplate rabbitTemplate;
    @Autowired
    private TransactionFactice transactionManager;
    @Autowired
    private ApplicationEventPublisher spring;
    private TransactionTemplate transaction;

    @BeforeEach
    void init() {
        reset(rabbitTemplate);
        transactionManager.commitImpossible = false;
        transaction = new TransactionTemplate(transactionManager);
    }

    @Test
    void publieUneFoisApresValidation(CapturedOutput journal) {
        repondre(true, false);
        Instant avant = Instant.now();

        transaction.executeWithoutResult(s -> {
            spring.publishEvent(PROGRAMME);
            verifyNoInteractions(rabbitTemplate); // rien avant le commit
        });

        ArgumentCaptor<Object> envoye = ArgumentCaptor.forClass(Object.class);
        ArgumentCaptor<CorrelationData> suivi = ArgumentCaptor.forClass(CorrelationData.class);
        verify(rabbitTemplate).convertAndSend(eq("santea.domain.events"), eq("CoachingProgramCreated"),
                envoye.capture(), suivi.capture());
        DomainEvent event = (DomainEvent) envoye.getValue();
        assertThat(event.eventId()).isNotNull();
        assertThat(suivi.getValue().getId()).isEqualTo(event.eventId().toString());
        assertThat(event.eventType()).isEqualTo("CoachingProgramCreated");
        assertThat(event.aggregateId()).isEqualTo("66");
        assertThat(event.occurredAt()).isBetween(avant, Instant.now());
        assertThat(event.payload()).hasSize(3).containsEntry("programmeId", 66L)
                .containsEntry("patientId", 7L).containsEntry("coachId", 4L);
        assertThat(journal).contains("Evenement publie : CoachingProgramCreated");
    }

    @Test
    void rienSiTransactionAnnulee() {
        transaction.executeWithoutResult(s -> {
            spring.publishEvent(PROGRAMME);
            s.setRollbackOnly();
        });
        verifyNoInteractions(rabbitTemplate);
    }

    @Test
    void rienSiErreurDansLaTransaction() {
        assertThatThrownBy(() -> transaction.executeWithoutResult(s -> {
            spring.publishEvent(PROGRAMME);
            throw new IllegalStateException("erreur");
        })).hasMessage("erreur");
        verifyNoInteractions(rabbitTemplate);
    }

    @Test
    void rienSiLaBaseRefuseLeCommit() {
        transactionManager.commitImpossible = true;
        assertThatThrownBy(() -> transaction.executeWithoutResult(s -> spring.publishEvent(PROGRAMME)))
                .isInstanceOf(TransactionSystemException.class);
        verifyNoInteractions(rabbitTemplate);
    }

    @Test
    void rabbitArreteSansEffetSurLaCreation(CapturedOutput journal) {
        doThrow(new AmqpConnectException(new ConnectException("test"))).when(rabbitTemplate)
                .convertAndSend(anyString(), anyString(), any(Object.class), any(CorrelationData.class));

        assertThatCode(() -> transaction.executeWithoutResult(s -> spring.publishEvent(PROGRAMME)))
                .doesNotThrowAnyException();

        assertThat(journal).contains("Evenement non confirme par RabbitMQ").contains("programme=66");
    }

    @Test
    void refusDuBrokerSignale(CapturedOutput journal) {
        repondre(false, false);
        transaction.executeWithoutResult(s -> spring.publishEvent(PROGRAMME));
        assertThat(journal).contains("Evenement refuse par RabbitMQ").doesNotContain("Evenement publie");
    }

    @Test
    void messageNonRouteSignale(CapturedOutput journal) {
        repondre(true, true);
        transaction.executeWithoutResult(s -> spring.publishEvent(PROGRAMME));
        assertThat(journal).contains("aucune queue ne l'attend").doesNotContain("Evenement publie");
    }

    @Test
    void filePleineSansEffetSurLaCreation(CapturedOutput journal) {
        CoachingEventPublisher sature = new CoachingEventPublisher(rabbitTemplate, tache -> {
            throw new TaskRejectedException("file pleine");
        });
        assertThatCode(() -> sature.programmeCree(PROGRAMME)).doesNotThrowAnyException();
        verifyNoInteractions(rabbitTemplate);
        assertThat(journal).contains("Evenement perdu, trop d'envois en attente");
    }

    private void repondre(boolean accepte, boolean nonRoute) {
        doAnswer(appel -> {
            CorrelationData suivi = appel.getArgument(3);
            if (nonRoute) {
                suivi.setReturned(new ReturnedMessage(new Message(new byte[0], new MessageProperties()),
                        312, "NO_ROUTE", RabbitMQConfig.EXCHANGE, RabbitMQConfig.PROGRAMME_CREE));
            }
            suivi.getFuture().complete(new CorrelationData.Confirm(accepte, null));
            return null;
        }).when(rabbitTemplate)
                .convertAndSend(anyString(), anyString(), any(Object.class), any(CorrelationData.class));
    }
}
