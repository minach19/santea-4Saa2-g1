package org.example.coaching.config;

import org.example.coaching.messaging.DomainEvent;
import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.rabbit.config.ContainerCustomizer;
import org.springframework.amqp.rabbit.listener.SimpleMessageListenerContainer;
import org.springframework.amqp.support.converter.DefaultJacksonJavaTypeMapper;
import org.springframework.amqp.support.converter.JacksonJsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import tools.jackson.databind.json.JsonMapper;

import java.util.Map;

/**
 * RabbitMQ entre Coaching et Nutrition. Desactive par defaut (coaching.rabbitmq.enabled=false) :
 * sans broker, Coaching n'essaie alors aucune connexion.
 * Les noms et les proprietes de l'exchange doivent rester identiques a ceux de common-events (Nutrition).
 */
@Configuration
@ConditionalOnProperty(name = "coaching.rabbitmq.enabled", havingValue = "true")
public class RabbitMQConfig {

    public static final String EXCHANGE = "santea.domain.events";
    public static final String PROGRAMME_CREE = "CoachingProgramCreated";
    public static final String PLAN_CREE = "NutritionPlanCreated";
    /** Publie par Nutrition quand un plan ou l'un de ses repas est modifie. */
    public static final String PLAN_MODIFIE = "NutritionPlanUpdated";
    public static final String QUEUE_NUTRITION = "santea.coaching.nutrition";
    public static final String DLQ_NUTRITION = QUEUE_NUTRITION + ".dlq";
    /** Publie par Appointment quand une consultation est terminee. */
    public static final String CONSULTATION_TERMINEE = "ConsultationCompleted";
    public static final String QUEUE_CONSULTATION = "santea.coaching.consultation";
    public static final String DLQ_CONSULTATION = QUEUE_CONSULTATION + ".dlq";
    /** Nom logique ecrit dans l'en-tete __TypeId__ : celui que Nutrition connait. */
    public static final String TYPE_PARTAGE = "com.santea.shared.events.DomainEvent";

    private static final int ENVOIS_EN_ATTENTE_MAX = 100;

    @Bean
    TopicExchange santeaDomainEventsExchange() {
        return new TopicExchange(EXCHANGE, true, false);
    }

    /** Un message refuse part dans la DLQ au lieu d'etre relu sans fin. */
    @Bean
    Queue coachingNutritionQueue() {
        return QueueBuilder.durable(QUEUE_NUTRITION)
                .deadLetterExchange("")
                .deadLetterRoutingKey(DLQ_NUTRITION)
                .build();
    }

    @Bean
    Queue coachingNutritionDlq() {
        return QueueBuilder.durable(DLQ_NUTRITION).build();
    }

    @Bean
    Binding coachingNutritionBinding(@Qualifier("coachingNutritionQueue") Queue queue, TopicExchange exchange) {
        return BindingBuilder.bind(queue).to(exchange).with(PLAN_CREE);
    }

    /** Meme file pour la modification d'un plan : Coaching readapte le programme et repond par email. */
    @Bean
    Binding coachingNutritionModificationBinding(@Qualifier("coachingNutritionQueue") Queue queue,
                                                 TopicExchange exchange) {
        return BindingBuilder.bind(queue).to(exchange).with(PLAN_MODIFIE);
    }

    /** File de Coaching pour ConsultationCompleted (Appointment) ; message refuse -> DLQ. */
    @Bean
    Queue coachingConsultationQueue() {
        return QueueBuilder.durable(QUEUE_CONSULTATION)
                .deadLetterExchange("")
                .deadLetterRoutingKey(DLQ_CONSULTATION)
                .build();
    }

    @Bean
    Queue coachingConsultationDlq() {
        return QueueBuilder.durable(DLQ_CONSULTATION).build();
    }

    @Bean
    Binding coachingConsultationBinding(@Qualifier("coachingConsultationQueue") Queue queue, TopicExchange exchange) {
        return BindingBuilder.bind(queue).to(exchange).with(CONSULTATION_TERMINEE);
    }

    @Bean
    MessageConverter rabbitMessageConverter(JsonMapper jsonMapper) {
        DefaultJacksonJavaTypeMapper types = new DefaultJacksonJavaTypeMapper();
        types.setIdClassMapping(Map.of(TYPE_PARTAGE, DomainEvent.class));
        JacksonJsonMessageConverter converter = new JacksonJsonMessageConverter(jsonMapper);
        converter.setJavaTypeMapper(types);
        return converter;
    }

    /** Par defaut, des identifiants RabbitMQ refuses empechent tout Coaching de demarrer : ici, il reessaie. */
    @Bean
    ContainerCustomizer<SimpleMessageListenerContainer> identifiantsRefusesNonBloquants() {
        return container -> container.setPossibleAuthenticationFailureFatal(false);
    }

    /** Envois en arriere-plan, un par un (ordre conserve). File limitee : au-dela, l'envoi est abandonne. */
    @Bean(defaultCandidate = false)
    ThreadPoolTaskExecutor rabbitEnvoiExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setThreadNamePrefix("rabbit-envoi-");
        executor.setCorePoolSize(1);
        executor.setMaxPoolSize(1);
        executor.setQueueCapacity(ENVOIS_EN_ATTENTE_MAX);
        // A l'arret de Coaching : laisse 10 s aux envois deja acceptes
        executor.setWaitForTasksToCompleteOnShutdown(true);
        executor.setAwaitTerminationSeconds(10);
        return executor;
    }
}
