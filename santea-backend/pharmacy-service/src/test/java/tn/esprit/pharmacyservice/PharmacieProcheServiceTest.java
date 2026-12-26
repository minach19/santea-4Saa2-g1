package tn.esprit.pharmacyservice;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import tn.esprit.pharmacyservice.client.OpenRouteServiceClient;
import tn.esprit.pharmacyservice.dto.OrsMatrixResponse;
import tn.esprit.pharmacyservice.entity.PharmacyLocation;
import tn.esprit.pharmacyservice.entity.StockPharmacie;
import tn.esprit.pharmacyservice.repository.PharmacyLocationRepository;
import tn.esprit.pharmacyservice.repository.StockRepository;
import tn.esprit.pharmacyservice.service.PharmacieProcheService;
import java.util.List;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class PharmacieProcheServiceTest {
    @Test void sortsStockedPharmaciesByRouteAndFallsBackToStraightLine() {
        PharmacyLocationRepository locations = mock(PharmacyLocationRepository.class); StockRepository stocks = mock(StockRepository.class);
        OpenRouteServiceClient ors = mock(OpenRouteServiceClient.class);
        when(stocks.findByProduitId("p1")).thenReturn(List.of(StockPharmacie.builder().id("s1").produitId("p1").pharmacyId("far").quantiteDisponible(2).build(), StockPharmacie.builder().id("s2").produitId("p1").pharmacyId("near").quantiteDisponible(4).build()));
        when(locations.findById("far")).thenReturn(Optional.of(PharmacyLocation.builder().pharmacyId("far").latitude(36.8).longitude(10.2).build()));
        when(locations.findById("near")).thenReturn(Optional.of(PharmacyLocation.builder().pharmacyId("near").latitude(36.81).longitude(10.18).build()));
        OrsMatrixResponse matrix = new OrsMatrixResponse(); matrix.setDistances(List.of(List.of(2000d, 500d))); matrix.setDurations(List.of(List.of(400d, 100d)));
        when(ors.matrix(anyString(), any())).thenReturn(matrix);
        PharmacieProcheService service = new PharmacieProcheService(locations, stocks, ors); ReflectionTestUtils.setField(service, "apiKey", "test-key");
        var result = service.proches("p1", 36.80, 10.20);
        assertEquals("near", result.get(0).pharmacyId()); assertEquals(100d, result.get(0).dureeSecondes());
        ReflectionTestUtils.setField(service, "apiKey", "");
        var fallback = service.proches("p1", 36.80, 10.20);
        assertEquals("VOL_OISEAU", fallback.get(0).calcul()); assertNull(fallback.get(0).dureeSecondes());
    }
}
