package org.example.coaching.messaging;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.amqp.AmqpConnectException;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.net.ConnectException;
import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

class NotificationEventPublisherTest {

    private final RabbitTemplate rabbit = mock(RabbitTemplate.class);
    private final JsonMapper json = JsonMapper.builder().build();
    private final NotificationEventPublisher publisher = new NotificationEventPublisher(rabbit, json);

    @Test
    void previentLePatientDeLaCreationPuisDeLaModification() throws Exception {
        publisher.programmeCree(new ProgrammeCree(66L, 13L, 4L));
        publisher.programmeModifie(new ProgrammeModifie(66L, 13L, 4L));
        publisher.arreter();

        ArgumentCaptor<Message> envois = ArgumentCaptor.forClass(Message.class);
        verify(rabbit, times(2)).send(eq("notification.exchange"), eq("notification.coaching"), envois.capture());
        JsonNode cree = json.readTree(envois.getAllValues().get(0).getBody());
        JsonNode modifie = json.readTree(envois.getAllValues().get(1).getBody());
        assertThat(cree.get("userId").asLong()).isEqualTo(13L);
        assertThat(cree.get("module").asString()).isEqualTo("COACHING");
        assertThat(cree.get("titre").asString()).isEqualTo("Nouveau programme sportif");
        assertThat(cree.get("eventId").asString()).hasSize(36).isNotEqualTo(modifie.get("eventId").asString());
        assertThat(modifie.get("titre").asString()).isEqualTo("Programme sportif mis à jour");
    }

    @Test
    void annonceLesSeancesAvecLeurDate() throws Exception {
        LocalDateTime date = LocalDateTime.of(2027, 1, 4, 18, 30);
        publisher.seancesAjoutees(new SeancesAjoutees(13L, 1, date));
        publisher.seancesAjoutees(new SeancesAjoutees(13L, 8, date));
        publisher.seanceDeplacee(new SeanceDeplacee(13L, date));
        publisher.arreter();

        ArgumentCaptor<Message> envois = ArgumentCaptor.forClass(Message.class);
        verify(rabbit, times(3)).send(eq("notification.exchange"), eq("notification.coaching"), envois.capture());
        assertThat(envois.getAllValues()).extracting(m -> json.readTree(m.getBody()).get("message").asString()).containsExactly(
                "Votre coach a ajouté une séance le 04/01/2027 à 18:30.",
                "Votre coach a ajouté 8 séances. La première est le 04/01/2027 à 18:30.",
                "Votre séance est maintenant prévue le 04/01/2027 à 18:30.");
    }

    @Test
    void unePanneDeRabbitNeBloqueRien() throws Exception {
        doThrow(new AmqpConnectException(new ConnectException("arrete")))
                .when(rabbit).send(anyString(), anyString(), any(Message.class));
        publisher.programmeCree(new ProgrammeCree(66L, 13L, 4L));
        publisher.programmeCree(new ProgrammeCree(67L, 13L, 4L));
        publisher.arreter();
        verify(rabbit, times(2)).send(anyString(), anyString(), any(Message.class));
    }
}
