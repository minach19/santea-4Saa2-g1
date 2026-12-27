package com.santea.pharmacy;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class UserClientTest {
    private MockRestServiceServer server;
    private UserClient client;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder();
        server = MockRestServiceServer.bindTo(builder).build();
        client = new UserClient(builder);
    }

    private void verification(String json) {
        server.expect(requestTo("http://user/api/users/7/verification?role=PHARMACIEN"))
                .andRespond(withSuccess(json, MediaType.APPLICATION_JSON));
    }

    @Test
    void pharmacienActifEtBonRoleEstAccepte() {
        verification("{\"id\":7,\"existe\":true,\"actif\":true,\"role\":\"PHARMACIEN\",\"roleValide\":true}");
        assertDoesNotThrow(() -> client.verifierPharmacien(7L));
    }

    @Test
    void utilisateurInconnuDonne404() {
        verification("{\"id\":7,\"existe\":false,\"actif\":false,\"role\":null,\"roleValide\":false}");
        ResponseStatusException erreur = assertThrows(ResponseStatusException.class, () -> client.verifierPharmacien(7L));
        assertEquals(HttpStatus.NOT_FOUND.value(), erreur.getStatusCode().value());
    }

    @Test
    void compteSuspenduDonne409() {
        verification("{\"id\":7,\"existe\":true,\"actif\":false,\"role\":\"PHARMACIEN\",\"roleValide\":true}");
        ResponseStatusException erreur = assertThrows(ResponseStatusException.class, () -> client.verifierPharmacien(7L));
        assertEquals(HttpStatus.CONFLICT.value(), erreur.getStatusCode().value());
    }

    @Test
    void mauvaisRoleDonne409() {
        verification("{\"id\":7,\"existe\":true,\"actif\":true,\"role\":\"PATIENT\",\"roleValide\":false}");
        ResponseStatusException erreur = assertThrows(ResponseStatusException.class, () -> client.verifierPharmacien(7L));
        assertEquals(HttpStatus.CONFLICT.value(), erreur.getStatusCode().value());
    }

    @Test
    void serviceUtilisateurEnPanneDonne503() {
        server.expect(requestTo("http://user/api/users/7/verification?role=PHARMACIEN")).andRespond(withServerError());
        ResponseStatusException erreur = assertThrows(ResponseStatusException.class, () -> client.verifierPharmacien(7L));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE.value(), erreur.getStatusCode().value());
    }

    @Test
    void unJetonDeCompteSuspenduDonne403() {
        server.expect(requestTo("http://user/api/users/me")).andRespond(withStatus(HttpStatus.FORBIDDEN));
        ResponseStatusException erreur = assertThrows(ResponseStatusException.class, client::verifierCompteActif);
        assertEquals(HttpStatus.FORBIDDEN.value(), erreur.getStatusCode().value());
    }

    @Test
    void unCompteActifPasse() {
        server.expect(requestTo("http://user/api/users/me")).andRespond(withSuccess("{\"id\":7}", MediaType.APPLICATION_JSON));
        assertDoesNotThrow(client::verifierCompteActif);
    }

    @Test
    void resumeLitLePharmacienEnDirect() {
        server.expect(requestTo("http://user/api/users/7"))
                .andRespond(withSuccess("{\"id\":7,\"nom\":\"Jaziri\",\"prenom\":\"Hela\",\"role\":\"PHARMACIEN\",\"specialite\":null,\"email\":\"x\"}", MediaType.APPLICATION_JSON));
        UserSummary resume = client.resume(7L);
        assertEquals("Jaziri", resume.nom());
        assertEquals("Hela", resume.prenom());
    }

    @Test
    void resumeDUnUtilisateurSupprimeEstNul() {
        server.expect(requestTo("http://user/api/users/7")).andRespond(withStatus(HttpStatus.NOT_FOUND));
        assertNull(client.resume(7L));
    }
}
