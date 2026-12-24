package com.santea.servicesantequotidienne.messaging;

import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.event.TransactionPhase;

@Component
public class ImcCalculationEventPublisher {

    private final RabbitTemplate rabbitTemplate;
    private final String queueName;

    public ImcCalculationEventPublisher(
            RabbitTemplate rabbitTemplate,
            @Value("${app.rabbitmq.imc-queue}") String queueName) {
        this.rabbitTemplate = rabbitTemplate;
        this.queueName = queueName;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void publishAfterCommit(ImcCalculationRequested event) {
        rabbitTemplate.convertAndSend(queueName, event.journeeSanteId().toString());
    }
}
