package tn.esprit.pharmacyservice;

import feign.FeignException;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import tn.esprit.pharmacyservice.client.UserClient;
import tn.esprit.pharmacyservice.config.CompteActif;
import tn.esprit.pharmacyservice.exception.ForbiddenException;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class CompteActifTest {

    private final UserClient utilisateurs = mock(UserClient.class);
    private final CompteActif compteActif = new CompteActif(utilisateurs);

    private boolean demande(String jeton) {
        MockHttpServletRequest requete = new MockHttpServletRequest("GET", "/api/produits");
        if (jeton != null) requete.addHeader("Authorization", jeton);
        return compteActif.preHandle(requete, null, null);
    }

    @Test
    void unCompteSuspenduEstRefuse() {
        when(utilisateurs.getUser("Bearer suspendu")).thenThrow(mock(FeignException.Forbidden.class));
        assertThrows(ForbiddenException.class, () -> demande("Bearer suspendu"));
        assertTrue(demande("Bearer actif"));
    }

    @Test
    void leCatalogueResteLisibleSansConnexionEtEnCasDePanne() {
        assertTrue(demande(null));
        verifyNoInteractions(utilisateurs);
        when(utilisateurs.getUser("Bearer x")).thenThrow(mock(FeignException.ServiceUnavailable.class));
        assertTrue(demande("Bearer x"));
    }
}
