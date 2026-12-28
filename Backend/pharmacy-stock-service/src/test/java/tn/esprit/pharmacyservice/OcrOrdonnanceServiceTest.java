package tn.esprit.pharmacyservice;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.util.ReflectionTestUtils;
import tn.esprit.pharmacyservice.client.OcrSpaceClient;
import tn.esprit.pharmacyservice.dto.OcrSpaceResponse;
import tn.esprit.pharmacyservice.entity.ProduitPharmaceutique;
import tn.esprit.pharmacyservice.entity.StockPharmacie;
import tn.esprit.pharmacyservice.repository.ProduitRepository;
import tn.esprit.pharmacyservice.repository.StockRepository;
import tn.esprit.pharmacyservice.service.OcrOrdonnanceService;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class OcrOrdonnanceServiceTest {
    /** Reponses reelles : ErrorMessage est un texte vide en cas de succes, une liste en cas d'erreur. */
    @Test void readsBothShapesOfErrorMessage() throws Exception {
        var json = new com.fasterxml.jackson.databind.ObjectMapper();
        var success = json.readValue("{\"ParsedResults\":[{\"ParsedText\":\"Amoxicilline\",\"ErrorMessage\":\"\"}],\"OCRExitCode\":1,\"IsErroredOnProcessing\":false,\"ErrorMessage\":\"\"}", OcrSpaceResponse.class);
        assertEquals("Amoxicilline", success.getParsedResults().get(0).getParsedText());
        var failure = json.readValue("{\"IsErroredOnProcessing\":true,\"ErrorMessage\":[\"Invalid key\"]}", OcrSpaceResponse.class);
        assertTrue(failure.isErroredOnProcessing()); assertEquals(List.of("Invalid key"), failure.getErrorMessage());
    }

    @Test void extractsTextAndProposesMatchingProductAndAvailableStock() {
        OcrSpaceClient client = mock(OcrSpaceClient.class); ProduitRepository products = mock(ProduitRepository.class); StockRepository stocks = mock(StockRepository.class);
        var product = ProduitPharmaceutique.builder().id("p1").nom("Amoxicilline").dci("amoxicillin").build();
        when(products.findAll()).thenReturn(List.of(product));
        when(stocks.findByProduitId("p1")).thenReturn(List.of(StockPharmacie.builder().id("s1").quantiteDisponible(8).build()));
        OcrSpaceResponse.ParsedResult parsed = new OcrSpaceResponse.ParsedResult(); parsed.setParsedText("AMOXICILLINE 500 mg");
        OcrSpaceResponse response = new OcrSpaceResponse(); response.setParsedResults(List.of(parsed));
        when(client.parse(eq("test-key"), anyString(), anyString(), any())).thenReturn(response);
        OcrOrdonnanceService service = new OcrOrdonnanceService(client, products, stocks);
        ReflectionTestUtils.setField(service, "apiKey", "test-key");
        ReflectionTestUtils.setField(service, "maxFileBytes", 1_048_576L);
        var result = service.scanner(new MockMultipartFile("file", "rx.png", "image/png", new byte[]{1,2,3}));
        assertEquals("AMOXICILLINE 500 mg", result.texteExtrait()); assertEquals(1, result.correspondances().size());
        assertEquals(8, result.correspondances().get(0).stocksDisponibles().get(0).getQuantiteDisponible());
        verify(stocks, never()).save(any());
    }
}
