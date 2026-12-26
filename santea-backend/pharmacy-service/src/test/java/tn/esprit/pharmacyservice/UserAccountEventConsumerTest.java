package tn.esprit.pharmacyservice;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageProperties;
import tn.esprit.pharmacyservice.config.RabbitConfig;
import tn.esprit.pharmacyservice.entity.ProcessedEvent;
import tn.esprit.pharmacyservice.event.UserAccountEvent;
import tn.esprit.pharmacyservice.entity.StockPharmacie;
import tn.esprit.pharmacyservice.messaging.UserAccountEventConsumer;
import tn.esprit.pharmacyservice.repository.ProcessedEventRepository;
import tn.esprit.pharmacyservice.repository.StockRepository;

import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class UserAccountEventConsumerTest {

    private StockRepository stocks;
    private ProcessedEventRepository processed;
    private UserAccountEventConsumer consumer;

    @BeforeEach
    void setUp() {
        stocks = mock(StockRepository.class);
        processed = mock(ProcessedEventRepository.class);
        consumer = new UserAccountEventConsumer(stocks, processed);
    }

    private static UserAccountEvent evt(String id, String type, String role, String statut) {
        return new UserAccountEvent(id, type, 5L, role, statut);
    }

    private static StockPharmacie stock(boolean suspendu) {
        return StockPharmacie.builder().id("s1").produitId("p1").pharmacyId("ph1")
                .pharmacienId("5").quantiteDisponible(20).suspendu(suspendu).build();
    }

    @Test
    void suspensionDuPharmacienRetireSesStocksDeLaVente() {
        StockPharmacie s = stock(false);
        when(stocks.findByPharmacienId("5")).thenReturn(List.of(s));

        consumer.onUserEvent(evt("e1", "USER_STATUS_CHANGED", "PHARMACIEN", "SUSPENDU"));

        assertTrue(s.isSuspendu());
        verify(stocks).saveAll(List.of(s));
        verify(processed).save(any(ProcessedEvent.class));
    }

    @Test
    void reactivationRemetLesStocksEnVente() {
        StockPharmacie s = stock(true);
        when(stocks.findByPharmacienId("5")).thenReturn(List.of(s));

        consumer.onUserEvent(evt("e2", "USER_STATUS_CHANGED", "PHARMACIEN", "ACTIF"));

        assertFalse(s.isSuspendu());
    }

    @Test
    void suppressionDuCompteRetireLesStocks() {
        StockPharmacie s = stock(false);
        when(stocks.findByPharmacienId("5")).thenReturn(List.of(s));

        consumer.onUserEvent(evt("e3", "USER_DELETED", "PHARMACIEN", "ACTIF"));

        assertTrue(s.isSuspendu());
    }

    @Test
    void evenementDejaTraiteEstIgnore() {
        when(processed.existsById("e4")).thenReturn(true);

        consumer.onUserEvent(evt("e4", "USER_STATUS_CHANGED", "PHARMACIEN", "SUSPENDU"));

        verifyNoInteractions(stocks);
        verify(processed, never()).save(any());
    }

    @Test
    void autreRoleNeTouchePasAuxStocksMaisEstMarqueTraite() {
        consumer.onUserEvent(evt("e5", "USER_STATUS_CHANGED", "PATIENT", "SUSPENDU"));

        verify(stocks, never()).findByPharmacienId(anyString());
        verify(processed).save(any(ProcessedEvent.class));
    }

    /** Le message reel de User Service (__TypeId__ = sa classe UserEvent) est lu par le convertisseur. */
    @Test
    void convertisseurLitLeMessageDeUserService() {
        MessageProperties props = new MessageProperties();
        props.setContentType(MessageProperties.CONTENT_TYPE_JSON);
        props.setHeader("__TypeId__", "tn.esprit.sante.user.dto.UserEvent");
        String json = "{\"eventId\":\"e9\",\"type\":\"USER_STATUS_CHANGED\",\"userId\":5,\"nom\":\"Ph\","
                + "\"prenom\":\"Test\",\"email\":\"ph@santea.tn\",\"role\":\"PHARMACIEN\","
                + "\"statut\":\"SUSPENDU\",\"date\":\"2026-12-08T10:00:00\"}";
        Object converti = new RabbitConfig().jsonMessageConverter()
                .fromMessage(new Message(json.getBytes(StandardCharsets.UTF_8), props));

        UserAccountEvent e = assertInstanceOf(UserAccountEvent.class, converti);
        assertEquals(5L, e.getUserId());
        assertEquals("SUSPENDU", e.getStatut());
        assertEquals("PHARMACIEN", e.getRole());
    }

    @Test
    void messageInvalideEstRejeteVersLaDlq() {
        assertThrows(AmqpRejectAndDontRequeueException.class,
                () -> consumer.onUserEvent(new UserAccountEvent(null, "USER_DELETED", 5L, "PHARMACIEN", "ACTIF")));
        assertThrows(AmqpRejectAndDontRequeueException.class, () -> consumer.onUserEvent(null));
        verifyNoInteractions(stocks);
    }
}
