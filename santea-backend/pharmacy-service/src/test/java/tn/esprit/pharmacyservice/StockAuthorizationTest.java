package tn.esprit.pharmacyservice;

import org.junit.jupiter.api.Test;
import tn.esprit.pharmacyservice.client.UserClient;
import tn.esprit.pharmacyservice.dto.UserDto;
import tn.esprit.pharmacyservice.exception.ForbiddenException;
import tn.esprit.pharmacyservice.messaging.StockEventPublisher;
import tn.esprit.pharmacyservice.repository.ProduitRepository;
import tn.esprit.pharmacyservice.repository.StockRepository;
import tn.esprit.pharmacyservice.service.StockService;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class StockAuthorizationTest {
    @Test void onlyActivePharmacistsCanWrite() {
        UserClient client = mock(UserClient.class);
        StockService service = new StockService(mock(StockRepository.class), mock(ProduitRepository.class), client, mock(StockEventPublisher.class));
        UserDto user = new UserDto();
        user.setRole("PHARMACIEN"); user.setStatut("ACTIF");
        when(client.getUser("Bearer token")).thenReturn(user);
        assertDoesNotThrow(() -> service.verifierPharmacien("Bearer token"));
        user.setStatut("SUSPENDU");
        assertThrows(ForbiddenException.class, () -> service.verifierPharmacien("Bearer token"));
        user.setStatut("ACTIF"); user.setRole("PATIENT");
        assertThrows(ForbiddenException.class, () -> service.verifierPharmacien("Bearer token"));
    }
}
