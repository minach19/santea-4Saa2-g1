package tn.esprit.pharmacyservice;

import org.junit.jupiter.api.Test;
import tn.esprit.pharmacyservice.client.OpenFdaClient;
import tn.esprit.pharmacyservice.dto.OpenFdaResponse;
import tn.esprit.pharmacyservice.entity.ProduitPharmaceutique;
import tn.esprit.pharmacyservice.entity.StockPharmacie;
import tn.esprit.pharmacyservice.repository.ProduitRepository;
import tn.esprit.pharmacyservice.repository.StockRepository;
import tn.esprit.pharmacyservice.service.OpenFdaService;
import java.util.List;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class OpenFdaServiceTest {
    @Test void returnsRecallAlertForProductInStockWithoutChangingStock() {
        OpenFdaClient client = mock(OpenFdaClient.class); ProduitRepository products = mock(ProduitRepository.class);
        StockRepository stocks = mock(StockRepository.class); StockPharmacie stock = StockPharmacie.builder().id("s1").produitId("p1").quantiteDisponible(7).build();
        ProduitPharmaceutique product = ProduitPharmaceutique.builder().id("p1").nom("Para").dci("acetaminophen").build();
        when(stocks.findAll()).thenReturn(List.of(stock)); when(products.findById("p1")).thenReturn(Optional.of(product));
        OpenFdaResponse.Record record = new OpenFdaResponse.Record(); record.setRecall_number("R1"); record.setStatus("Ongoing");
        OpenFdaResponse response = new OpenFdaResponse(); response.setResults(List.of(record));
        when(client.searchEnforcement(anyString(), eq(100), any())).thenReturn(response);
        var alerts = new OpenFdaService(client, products, stocks).rappelsEnStock();
        assertEquals(1, alerts.size()); assertEquals("R1", alerts.get(0).recallNumber());
        assertTrue(alerts.get(0).avertissement().contains("américaine"));
        assertEquals(7, stock.getQuantiteDisponible()); verify(stocks, never()).save(any());
    }
}
