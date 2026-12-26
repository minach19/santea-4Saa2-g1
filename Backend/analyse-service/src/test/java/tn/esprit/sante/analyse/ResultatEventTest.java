package tn.esprit.sante.analyse;

import org.junit.jupiter.api.Test;
import org.springframework.amqp.AmqpConnectException;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import tn.esprit.sante.analyse.config.RabbitMQConfig;
import tn.esprit.sante.analyse.entities.Notification;
import tn.esprit.sante.analyse.messaging.ResultatEvent;
import tn.esprit.sante.analyse.messaging.ResultatEventProducer;
import tn.esprit.sante.analyse.repositories.AppareilPushRepository;
import tn.esprit.sante.analyse.repositories.NotificationRepository;
import tn.esprit.sante.analyse.repositories.ResultatAnalyseRepository;
import tn.esprit.sante.analyse.services.FirebaseService;
import tn.esprit.sante.analyse.services.NotificationService;

import java.net.ConnectException;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Evenements asynchrones : ni broker, ni base, ni Firebase. */
class ResultatEventTest {

    private static final ResultatEvent EVENT = new ResultatEvent("e1", ResultatEvent.Type.CREE, 5L, 11L, "Glycemie");

    private final NotificationRepository notifications = mock(NotificationRepository.class);
    private final ResultatAnalyseRepository resultats = mock(ResultatAnalyseRepository.class);
    private final FirebaseService firebase = mock(FirebaseService.class);
    private final NotificationService service =
            new NotificationService(notifications, mock(AppareilPushRepository.class), resultats, firebase);

    @Test
    void creeUneNotificationPuisEnvoieLePush() {
        when(resultats.existsById(5L)).thenReturn(true);
        when(notifications.save(any())).thenAnswer(i -> i.getArgument(0));
        service.traiter(EVENT);
        verify(notifications).save(argThat((Notification n) -> n.getUserId() == 11L && n.getMessage().startsWith("Glycemie")));
        verify(firebase).envoyer(any());
    }

    @Test
    void ignoreUnMessageDejaTraite() {
        when(notifications.existsByEventId("e1")).thenReturn(true);
        service.traiter(EVENT);
        verify(notifications, never()).save(any());
        verifyNoInteractions(firebase);
    }

    @Test
    void ignoreUnResultatSupprime() {
        service.traiter(EVENT);
        verify(notifications, never()).save(any());
    }

    @Test
    void traiteDirectementQuandRabbitMqEstArrete() {
        RabbitTemplate rabbit = mock(RabbitTemplate.class);
        NotificationService notificationService = mock(NotificationService.class);
        ResultatEventProducer producer = new ResultatEventProducer(rabbit, notificationService);

        producer.publier(EVENT);
        verify(rabbit).convertAndSend(RabbitMQConfig.EXCHANGE, "analyse.resultat.cree", EVENT);
        verifyNoInteractions(notificationService);

        doThrow(new AmqpConnectException(new ConnectException())).when(rabbit).convertAndSend(anyString(), anyString(), any(Object.class));
        producer.publier(EVENT);
        verify(notificationService).traiter(EVENT);
    }
}
