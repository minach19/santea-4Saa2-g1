package tn.esprit.pharmacyservice;

import org.junit.jupiter.api.Test;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageProperties;
import tn.esprit.pharmacyservice.config.RabbitConfig;
import tn.esprit.pharmacyservice.entity.ProcessedEvent;
import tn.esprit.pharmacyservice.event.DomainEvent;
import tn.esprit.pharmacyservice.messaging.ReservationEventConsumer;
import tn.esprit.pharmacyservice.repository.ProcessedEventRepository;
import tn.esprit.pharmacyservice.service.ReservationService;

import java.nio.charset.StandardCharsets;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class ReservationEventConsumerTest {

    private final ReservationService service = mock(ReservationService.class);
    private final ProcessedEventRepository traites = mock(ProcessedEventRepository.class);
    private final ReservationEventConsumer consumer = new ReservationEventConsumer(service, traites);

    @Test
    void demandeTraiteeUneSeuleFois() {
        DomainEvent e = DomainEvent.of(RabbitConfig.RESERVATION_REQUESTED, "r1", Map.of("quantite", 1));
        consumer.onReservationRequested(e);
        verify(service).traiterDemande("r1");
        verify(traites).save(any(ProcessedEvent.class));

        when(traites.existsById(e.eventId().toString())).thenReturn(true);
        consumer.onReservationRequested(e);
        verify(service, times(1)).traiterDemande("r1");
    }

    @Test
    void messageInvalideVaEnDlq() {
        assertThrows(AmqpRejectAndDontRequeueException.class,
                () -> consumer.onReservationRequested(DomainEvent.of("AutreType", "r1", Map.of())));
        assertThrows(AmqpRejectAndDontRequeueException.class, () -> consumer.onReservationRequested(null));
        verifyNoInteractions(service);
    }

    /** Le message publie par Pharmacy (contrat commun) est relu par le convertisseur. */
    @Test
    void allerRetourParLeConvertisseur() {
        var converter = new RabbitConfig().jsonMessageConverter();
        DomainEvent e = DomainEvent.of(RabbitConfig.RESERVATION_REQUESTED, "r1", Map.of("pharmacyId", "PH-1"));
        Message m = converter.toMessage(e, new MessageProperties());

        assertEquals(RabbitConfig.TYPE_PARTAGE, m.getMessageProperties().getHeaders().get("__TypeId__"));
        DomainEvent relu = assertInstanceOf(DomainEvent.class, converter.fromMessage(m));
        assertEquals("r1", relu.aggregateId());
        assertEquals(e.eventId(), relu.eventId());
        String json = new String(m.getBody(), StandardCharsets.UTF_8);
        assertTrue(json.contains("\"eventType\":\"ReservationRequested\""));
    }
}
