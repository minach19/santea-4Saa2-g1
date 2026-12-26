package com.santea.servicesantequotidienne.messaging;

import org.springframework.amqp.core.TopicExchange;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Exchange commun des notifications. La file appartient au module notifications, qui la declare. */
@Configuration
public class NotificationRabbitConfig {

    public static final String EXCHANGE = "notification.exchange";

    @Bean
    public TopicExchange notificationExchange() {
        return new TopicExchange(EXCHANGE, true, false);
    }
}
