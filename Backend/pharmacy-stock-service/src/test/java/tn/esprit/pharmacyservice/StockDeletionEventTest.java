package tn.esprit.pharmacyservice;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import tn.esprit.pharmacyservice.client.UserClient;
import tn.esprit.pharmacyservice.config.RabbitConfig;
import tn.esprit.pharmacyservice.dto.UserDto;
import tn.esprit.pharmacyservice.entity.ProduitPharmaceutique;
import tn.esprit.pharmacyservice.entity.StatutDisponibilite;
import tn.esprit.pharmacyservice.entity.StockPharmacie;
import tn.esprit.pharmacyservice.event.StockUpdatedEvent;
import tn.esprit.pharmacyservice.messaging.StockEventPublisher;
import tn.esprit.pharmacyservice.repository.ProduitRepository;
import tn.esprit.pharmacyservice.repository.StockRepository;
import tn.esprit.pharmacyservice.service.ProduitService;
import tn.esprit.pharmacyservice.service.StockService;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class StockDeletionEventTest {
    private StockPharmacie stock(String id) {
        return StockPharmacie.builder().id(id).produitId("p1").pharmacyId("ph1")
                .quantiteDisponible(12).prixVente(8.5).statutDisponibilite(StatutDisponibilite.DISPONIBLE).build();
    }

    @Test void deletedEventClearlyDistinguishesDeletionFromOutOfStock() {
        RabbitTemplate rabbit = mock(RabbitTemplate.class);
        StockEventPublisher publisher = new StockEventPublisher(rabbit);
        publisher.publishStockDeleted(stock("s1"));
        ArgumentCaptor<StockUpdatedEvent> event = ArgumentCaptor.forClass(StockUpdatedEvent.class);
        verify(rabbit).convertAndSend(eq(RabbitConfig.PHARMACY_EXCHANGE), eq(RabbitConfig.STOCK_UPDATED_KEY), event.capture());
        assertEquals("DELETED", event.getValue().getAction());
        assertEquals("SUPPRIME", event.getValue().getStatut());
        assertEquals(0, event.getValue().getQuantite());
        assertEquals("p1", event.getValue().getProduitId());
        assertEquals("ph1", event.getValue().getPharmacyId());
        assertNotNull(event.getValue().getEventId());
    }

    @Test void deletionIsPublishedOnlyAfterSuccessfulStockDeletion() {
        StockRepository stocks = mock(StockRepository.class);
        UserClient userClient = mock(UserClient.class);
        StockEventPublisher publisher = mock(StockEventPublisher.class);
        UserDto user = new UserDto(); user.setRole("PHARMACIEN"); user.setStatut("ACTIF");
        when(userClient.getUser("Bearer token")).thenReturn(user);
        StockPharmacie stock = stock("s1"); when(stocks.findById("s1")).thenReturn(Optional.of(stock));
        StockService service = new StockService(stocks, mock(ProduitRepository.class), userClient, publisher);
        service.delete("s1", "Bearer token");
        InOrder order = inOrder(stocks, publisher);
        order.verify(stocks).deleteById("s1"); order.verify(publisher).publishStockDeleted(stock);
    }

    @Test void deletingProductPublishesForEachRemovedStock() {
        StockRepository stocks = mock(StockRepository.class);
        ProduitRepository products = mock(ProduitRepository.class);
        StockEventPublisher publisher = mock(StockEventPublisher.class);
        StockPharmacie first = stock("s1"), second = stock("s2");
        when(products.findById("p1")).thenReturn(Optional.of(new ProduitPharmaceutique()));
        when(stocks.findByProduitId("p1")).thenReturn(List.of(first, second));
        new ProduitService(products, stocks, publisher).delete("p1");
        InOrder order = inOrder(stocks, products, publisher);
        order.verify(stocks).deleteById("s1"); order.verify(publisher).publishStockDeleted(first);
        order.verify(stocks).deleteById("s2"); order.verify(publisher).publishStockDeleted(second);
        order.verify(products).deleteById("p1");
    }

    @Test void failedDeletionDoesNotPublishEvent() {
        StockRepository stocks = mock(StockRepository.class);
        UserClient userClient = mock(UserClient.class);
        StockEventPublisher publisher = mock(StockEventPublisher.class);
        UserDto user = new UserDto(); user.setRole("PHARMACIEN"); user.setStatut("ACTIF");
        when(userClient.getUser("Bearer token")).thenReturn(user);
        when(stocks.findById("s1")).thenReturn(Optional.of(stock("s1")));
        doThrow(new IllegalStateException("database unavailable")).when(stocks).deleteById("s1");
        StockService service = new StockService(stocks, mock(ProduitRepository.class), userClient, publisher);
        assertThrows(IllegalStateException.class, () -> service.delete("s1", "Bearer token"));
        verifyNoInteractions(publisher);
    }
}
