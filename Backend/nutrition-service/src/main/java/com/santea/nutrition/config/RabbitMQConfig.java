package com.santea.nutrition.config;

import com.santea.shared.events.RabbitEventsConfiguration;
import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;

@Configuration
@Import(RabbitEventsConfiguration.class)
public class RabbitMQConfig {

    public static final String NUTRITION_QUEUE =
            "santea.nutrition.coaching";

    public static final String COACHING_EVENT =
            "CoachingProgramCreated";

    @Bean
    public Queue nutritionCoachingQueue() {
        return new Queue(NUTRITION_QUEUE, true);
    }

    @Bean
    public Binding nutritionCoachingBinding(
            Queue nutritionCoachingQueue,
            TopicExchange santeaDomainEventsExchange) {

        return BindingBuilder
                .bind(nutritionCoachingQueue)
                .to(santeaDomainEventsExchange)
                .with(COACHING_EVENT);
    }
}