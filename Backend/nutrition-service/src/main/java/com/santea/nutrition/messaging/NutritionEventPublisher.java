package com.santea.nutrition.messaging;

import com.santea.shared.events.DomainEvent;
import com.santea.shared.events.RabbitEventPublisher;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
@RequiredArgsConstructor
@Slf4j
public class NutritionEventPublisher {

    private final RabbitEventPublisher rabbitEventPublisher;

    @TransactionalEventListener(
            phase = TransactionPhase.AFTER_COMMIT
    )
    public void publishNutritionPlanCreated(DomainEvent event) {

        if ("NutritionPlanCreated".equals(event.eventType())) {

            try {
                rabbitEventPublisher.publish(event);

                log.info(
                        "Evenement NutritionPlanCreated publie : {}",
                        event.aggregateId()
                );

            } catch (Exception e) {

                log.error(
                        "Echec de publication NutritionPlanCreated",
                        e
                );
            }
        }
    }
}