package com.santea.nutrition.messaging;

import com.santea.nutrition.config.RabbitMQConfig;
import com.santea.shared.events.DomainEvent;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
@Slf4j
public class CoachingEventConsumer {

    @RabbitListener(
            queues = RabbitMQConfig.NUTRITION_QUEUE
    )
    public void receiveCoachingEvent(DomainEvent event) {

        if ("CoachingProgramCreated".equals(event.eventType())) {

            log.info(
                    "Nouveau programme sportif recu : {}",
                    event.aggregateId()
            );

            log.info(
                    "Patient concerne : {}",
                    event.payload().get("patientId")
            );

            log.info(
                    "Le nutritionniste doit reevaluer "
                            + "le plan alimentaire si necessaire."
            );
        }
    }
}