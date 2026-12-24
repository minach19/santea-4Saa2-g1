package org.example.coaching.config;

import org.example.coaching.messaging.CoachingEventPublisher;
import org.example.coaching.messaging.DomainEvent;
import org.example.coaching.messaging.NutritionEventConsumer;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.rabbit.connection.CachingConnectionFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.amqp.rabbit.listener.RabbitListenerEndpointRegistry;
import org.springframework.amqp.support.converter.MessageConversionException;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.jackson.autoconfigure.JacksonAutoConfiguration;
import org.springframework.boot.rabbitmq.autoconfigure.RabbitAutoConfiguration;
import org.springframework.boot.test.context.ConfigDataApplicationContextInitializer;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Contrat RabbitMQ avec Nutrition : noms, queues et JSON. Aucun broker, aucune base. */
class RabbitMQConfigTest {

    /** Message reellement produit par le convertisseur de Nutrition (branche nutrition, c0f7a8d). */
    private static final String PLAN_DE_NUTRITION = """
            {"eventId":"bd1ab114-356b-425d-a08b-884bbdd7aaed","eventType":"NutritionPlanCreated",
             "occurredAt":"2026-12-01T12:02:28.088052Z","aggregateId":"12",
             "payload":{"planId":12,"patientId":7,"nutritionistId":5}}""";

    private final JsonMapper json = JsonMapper.builder().build();
    private final MessageConverter converter = new RabbitMQConfig().rabbitMessageConverter(json);

    private final ApplicationContextRunner contexte = new ApplicationContextRunner()
            .withInitializer(new ConfigDataApplicationContextInitializer())
            .withConfiguration(AutoConfigurations.of(JacksonAutoConfiguration.class, RabbitAutoConfiguration.class))
            .withUserConfiguration(RabbitMQConfig.class, CoachingEventPublisher.class, NutritionEventConsumer.class)
            .withPropertyValues("spring.rabbitmq.listener.simple.auto-startup=false");

    @Test
    void desactiveParDefaut() {
        contexte.run(c -> {
            assertThat(c).hasNotFailed()
                    .doesNotHaveBean(RabbitMQConfig.class)
                    .doesNotHaveBean(CoachingEventPublisher.class)
                    .doesNotHaveBean(NutritionEventConsumer.class)
                    .doesNotHaveBean(Queue.class);
            assertThat(c.getBean(RabbitListenerEndpointRegistry.class).getListenerContainers()).isEmpty();
        });
    }

    @Test
    void exchangeQueuesEtLiaison() {
        contexte.withPropertyValues("coaching.rabbitmq.enabled=true").run(c -> {
            assertThat(c).hasNotFailed();
            TopicExchange exchange = c.getBean(TopicExchange.class);
            assertThat(exchange.getName()).isEqualTo("santea.domain.events");
            assertThat(exchange.isDurable()).isTrue();
            assertThat(exchange.isAutoDelete()).isFalse();
            assertThat(exchange.getArguments()).isEmpty();

            Queue queue = c.getBean("coachingNutritionQueue", Queue.class);
            assertThat(queue.getName()).isEqualTo("santea.coaching.nutrition");
            assertThat(queue.isDurable()).isTrue();
            assertThat(queue.getArguments()).containsOnly(
                    Map.entry("x-dead-letter-exchange", ""),
                    Map.entry("x-dead-letter-routing-key", "santea.coaching.nutrition.dlq"));

            Queue dlq = c.getBean("coachingNutritionDlq", Queue.class);
            assertThat(dlq.getName()).isEqualTo("santea.coaching.nutrition.dlq");
            assertThat(dlq.isDurable()).isTrue();

            // Coaching ne declare pas la queue de Nutrition (chaque service declare la sienne)
            assertThat(c.getBeansOfType(Queue.class)).hasSize(4);
            assertThat(c.getBeansOfType(Binding.class)).hasSize(3);
            Binding liaison = c.getBean("coachingNutritionBinding", Binding.class);
            assertThat(liaison.getRoutingKey()).isEqualTo("NutritionPlanCreated");
            assertThat(liaison.getDestination()).isEqualTo("santea.coaching.nutrition");
            assertThat(liaison.getExchange()).isEqualTo("santea.domain.events");
            // Modification d'un plan : meme file, Coaching readapte le programme et repond par email
            Binding modification = c.getBean("coachingNutritionModificationBinding", Binding.class);
            assertThat(modification.getRoutingKey()).isEqualTo("NutritionPlanUpdated");
            assertThat(modification.getDestination()).isEqualTo("santea.coaching.nutrition");
            assertThat(modification.getExchange()).isEqualTo("santea.domain.events");

            Queue consultation = c.getBean("coachingConsultationQueue", Queue.class);
            assertThat(consultation.getName()).isEqualTo("santea.coaching.consultation");
            assertThat(consultation.getArguments()).containsOnly(
                    Map.entry("x-dead-letter-exchange", ""),
                    Map.entry("x-dead-letter-routing-key", "santea.coaching.consultation.dlq"));
            assertThat(c.getBean("coachingConsultationDlq", Queue.class).getName())
                    .isEqualTo("santea.coaching.consultation.dlq");
            Binding liaisonConsultation = c.getBean("coachingConsultationBinding", Binding.class);
            assertThat(liaisonConsultation.getRoutingKey()).isEqualTo("ConsultationCompleted");
            assertThat(liaisonConsultation.getDestination()).isEqualTo("santea.coaching.consultation");
            assertThat(liaisonConsultation.getExchange()).isEqualTo("santea.domain.events");
        });
    }

    @Test
    void reglagesDeApplicationProperties() {
        contexte.withPropertyValues("coaching.rabbitmq.enabled=true").run(c -> {
            CachingConnectionFactory connexion = c.getBean(CachingConnectionFactory.class);
            assertThat(connexion.getRabbitConnectionFactory().getConnectionTimeout()).isEqualTo(2000);
            assertThat(connexion.getRabbitConnectionFactory().getChannelRpcTimeout()).isEqualTo(5000);
            assertThat(connexion.isPublisherConfirms()).isTrue();
            assertThat(connexion.isPublisherReturns()).isTrue();
            assertThat(c.getBean(RabbitTemplate.class).getMessageConverter())
                    .isSameAs(c.getBean("rabbitMessageConverter"));
        });
    }

    /** Vu avec un vrai broker : sans ce reglage, un mauvais mot de passe RabbitMQ bloque le demarrage de Coaching. */
    @Test
    void identifiantsRefusesNonBloquants() {
        contexte.withPropertyValues("coaching.rabbitmq.enabled=true").run(c ->
                assertThat(c.getBean(RabbitListenerEndpointRegistry.class).getListenerContainers())
                        .singleElement()
                        .extracting("possibleAuthenticationFailureFatal").isEqualTo(false));
    }

    @Test
    void messagePublieAuFormatDeNutrition() {
        DomainEvent event = DomainEvent.of("CoachingProgramCreated", "66",
                Map.of("programmeId", 66L, "patientId", 7L, "coachId", 4L));

        Message message = converter.toMessage(event, new MessageProperties());

        assertThat(message.getMessageProperties().getContentType()).isEqualTo("application/json");
        assertThat(message.getMessageProperties().getHeaders())
                .containsOnly(Map.entry("__TypeId__", "com.santea.shared.events.DomainEvent"));
        JsonNode n = json.readTree(message.getBody());
        assertThat(n.propertyNames()).containsExactlyInAnyOrder(
                "eventId", "eventType", "occurredAt", "aggregateId", "payload");
        assertThat(UUID.fromString(n.get("eventId").asString())).isEqualTo(event.eventId());
        assertThat(n.get("eventType").asString()).isEqualTo("CoachingProgramCreated");
        assertThat(n.get("occurredAt").isString()).isTrue();
        assertThat(Instant.parse(n.get("occurredAt").asString())).isEqualTo(event.occurredAt());
        assertThat(n.get("aggregateId").isString()).isTrue();
        assertThat(n.get("aggregateId").asString()).isEqualTo("66");
        assertThat(n.get("payload").propertyNames())
                .containsExactlyInAnyOrder("programmeId", "patientId", "coachId");
        assertThat(n.get("payload").get("patientId").isIntegralNumber()).isTrue();
        assertThat(n.get("payload").get("patientId").asLong()).isEqualTo(7);
    }

    @ParameterizedTest
    @ValueSource(strings = {"com.santea.shared.events.DomainEvent", "type.inconnu.Autre", ""})
    void messageDeNutritionLisible(String typeId) {
        DomainEvent event = (DomainEvent) converter.fromMessage(message(PLAN_DE_NUTRITION, typeId));

        assertThat(event.eventId()).isEqualTo(UUID.fromString("bd1ab114-356b-425d-a08b-884bbdd7aaed"));
        assertThat(event.eventType()).isEqualTo("NutritionPlanCreated");
        assertThat(event.occurredAt()).isEqualTo(Instant.parse("2026-12-01T12:02:28.088052Z"));
        assertThat(event.aggregateId()).isEqualTo("12");
        assertThat(event.payload()).containsEntry("planId", 12).containsEntry("patientId", 7);
    }

    @Test
    void grandIdentifiantSansPerte() {
        DomainEvent event = (DomainEvent) converter.fromMessage(message(
                PLAN_DE_NUTRITION.replace("\"planId\":12", "\"planId\":9007199254740993"), ""));
        assertThat(event.payload()).containsEntry("planId", 9007199254740993L);
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "{", "[]", "texte", "{\"eventId\":\"pas-un-uuid\"}", "{\"occurredAt\":\"demain\"}"})
    void jsonIllisibleRefuse(String corps) {
        Message message = message(corps, "");
        assertThatThrownBy(() -> converter.fromMessage(message)).isInstanceOf(MessageConversionException.class);
    }

    private static Message message(String corps, String typeId) {
        MessageProperties p = new MessageProperties();
        p.setContentType("application/json");
        p.setInferredArgumentType(DomainEvent.class);
        if (!typeId.isEmpty()) {
            p.setHeader("__TypeId__", typeId);
        }
        return new Message(corps.getBytes(StandardCharsets.UTF_8), p);
    }
}
