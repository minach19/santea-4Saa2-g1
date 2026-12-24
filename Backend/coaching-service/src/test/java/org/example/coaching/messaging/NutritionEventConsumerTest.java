package org.example.coaching.messaging;

import org.example.coaching.config.RabbitMQConfig;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.rabbit.connection.Connection;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;
import org.springframework.amqp.rabbit.listener.ConditionalRejectingErrorHandler;
import org.springframework.amqp.rabbit.test.TestRabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.jackson.autoconfigure.JacksonAutoConfiguration;
import org.springframework.boot.rabbitmq.autoconfigure.RabbitAutoConfiguration;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;
import org.springframework.test.util.ReflectionTestUtils;

import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.mock;

/**
 * Reception de NutritionPlanCreated : le vrai @RabbitListener et le vrai convertisseur,
 * mais TestRabbitTemplate livre les messages sans broker.
 */
@ExtendWith(OutputCaptureExtension.class)
@SpringJUnitConfig(NutritionEventConsumerTest.Config.class)
@TestPropertySource(properties = {
        "coaching.rabbitmq.enabled=true",
        "spring.rabbitmq.listener.simple.auto-startup=false"
})
class NutritionEventConsumerTest {

    @Configuration
    @ImportAutoConfiguration({JacksonAutoConfiguration.class, RabbitAutoConfiguration.class})
    @Import({RabbitMQConfig.class, NutritionEventConsumer.class})
    static class Config {
        @Bean
        ConnectionFactory connectionFactory() {
            ConnectionFactory factory = mock(ConnectionFactory.class);
            Connection connexion = mock(Connection.class);
            com.rabbitmq.client.Channel canal = mock(com.rabbitmq.client.Channel.class);
            given(factory.createConnection()).willReturn(connexion);
            given(connexion.createChannel(anyBoolean())).willReturn(canal);
            given(canal.isOpen()).willReturn(true);
            return factory;
        }

        @Bean
        TestRabbitTemplate testRabbitTemplate(ConnectionFactory factory) {
            return new TestRabbitTemplate(factory);
        }
    }

    @Autowired
    private TestRabbitTemplate rabbit;

    @Test
    void planValide(CapturedOutput journal) {
        UUID id = UUID.randomUUID();
        assertThat(livrer(plan(id, "12", "7"))).isNull();
        assertThat(journal).contains("Nouveau plan nutritionnel : plan=12 patient=7 eventId=" + id);
    }

    @Test
    void planModifieAccepte(CapturedOutput journal) {
        UUID id = UUID.randomUUID();
        String json = plan(id, "16", "7").replace("NutritionPlanCreated", "NutritionPlanUpdated");
        assertThat(livrer(json)).isNull();
        assertThat(journal).contains("Plan nutritionnel modifie : plan=16 patient=7 eventId=" + id);
    }

    @Test
    void grandsIdentifiants(CapturedOutput journal) {
        assertThat(livrer(plan(UUID.randomUUID(), "9007199254740993", "3000000000"))).isNull();
        assertThat(journal).contains("plan=9007199254740993 patient=3000000000");
    }

    @Test
    void champInconnuTolere(CapturedOutput journal) {
        String json = plan(UUID.randomUUID(), "13", "7").replace("{\"eventId\"", "{\"nouveau\":true,\"eventId\"");
        assertThat(livrer(json)).isNull();
        assertThat(journal).contains("plan=13");
    }

    @Test
    void doublonIgnore(CapturedOutput journal) {
        String json = plan(UUID.randomUUID(), "14", "7");
        assertThat(livrer(json)).isNull();
        assertThat(livrer(json)).isNull();
        assertThat(journal.getOut().split("plan=14 ", -1)).hasSize(2);
        assertThat(journal).contains("Evenement deja recu, ignore");
    }

    @Test
    void messageInvalidePuisCorrigeEstTraite(CapturedOutput journal) {
        UUID id = UUID.randomUUID();
        refuse(plan(id, "0", "7"));
        assertThat(livrer(plan(id, "15", "7"))).isNull();
        assertThat(journal).contains("plan=15");
    }

    @Test
    void memoireDesDoublonsLimitee() {
        NutritionEventConsumer consumer = new NutritionEventConsumer();
        for (int i = 0; i < 1500; i++) {
            consumer.recevoir(DomainEvent.of("NutritionPlanCreated", "1", Map.of("planId", 1, "patientId", 7)));
        }
        assertThat((Set<?>) ReflectionTestUtils.getField(consumer, "dejaRecus")).hasSize(1000);
    }

    @ParameterizedTest
    @CsvSource({"0,7", "-1,7", "1.5,7", "1.0,7", "'\"12\"',7", "null,7", "true,7", "12,0", "12,null", "12,'\"7\"'",
            "99999999999999999999,7", "{},7", "[],7"})
    void identifiantInvalideRefuse(String planId, String patientId) {
        refuse(plan(UUID.randomUUID(), planId, patientId));
    }

    @ParameterizedTest
    @ValueSource(strings = {"eventId", "eventType", "occurredAt", "aggregateId", "payload"})
    void champAbsentRefuse(String champ) {
        refuse(plan(UUID.randomUUID(), "12", "7").replace("\"" + champ + "\"", "\"autre\""));
    }

    @ParameterizedTest
    @ValueSource(strings = {"CoachingProgramCreated", "nutritionplancreated", "NutritionPlanDeleted", ""})
    void autreTypeRefuse(String type) {
        refuse(plan(UUID.randomUUID(), "12", "7").replace("NutritionPlanCreated", type));
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "{", "[]", "null", "texte", "{}", "{\"eventId\":\"x\"}", "12"})
    void corpsMalFormeRefuse(String corps) {
        refuse(corps);
    }

    private static String plan(UUID id, String planId, String patientId) {
        return "{\"eventId\":\"" + id + "\",\"eventType\":\"NutritionPlanCreated\","
                + "\"occurredAt\":\"2026-12-01T12:02:28.088052Z\",\"aggregateId\":\"12\","
                + "\"payload\":{\"planId\":" + planId + ",\"patientId\":" + patientId + ",\"nutritionistId\":5}}";
    }

    /** Refuse = jamais remis dans la queue (RabbitMQ l'envoie alors dans la DLQ). */
    private void refuse(String corps) {
        Throwable erreur = livrer(corps);
        assertThat(erreur).as("message accepte a tort : %s", corps).isNotNull();
        // Decision du conteneur Spring, comme avec un vrai broker
        Throwable decision = catchThrowable(() -> new ConditionalRejectingErrorHandler().handleError(erreur));
        assertThat(rejetSansRelecture(decision == null ? erreur : decision))
                .as("rejet sans relecture : %s", corps).isTrue();
    }

    private static boolean rejetSansRelecture(Throwable t) {
        for (Throwable x = t; x != null; x = x.getCause()) {
            if (x instanceof AmqpRejectAndDontRequeueException) {
                return true;
            }
        }
        return false;
    }

    /** TestRabbitTemplate livre par nom de queue : il ne connait pas les liaisons (verifiees dans RabbitMQConfigTest). */
    private Throwable livrer(String corps) {
        MessageProperties p = new MessageProperties();
        p.setContentType("application/json");
        p.setHeader("__TypeId__", RabbitMQConfig.TYPE_PARTAGE);
        Message message = new Message(corps.getBytes(StandardCharsets.UTF_8), p);
        return catchThrowable(() -> rabbit.send("", RabbitMQConfig.QUEUE_NUTRITION, message));
    }
}
