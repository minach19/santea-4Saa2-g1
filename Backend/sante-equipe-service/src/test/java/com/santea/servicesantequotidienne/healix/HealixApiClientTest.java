package com.santea.servicesantequotidienne.healix;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;
import org.springframework.http.HttpStatus;

class HealixApiClientTest {
    private MockRestServiceServer server;
    private HealixApiClient client;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder();
        server = MockRestServiceServer.bindTo(builder).build();
        client = new HealixApiClient(builder.baseUrl("https://healix.test").build());
    }

    @Test
    void readsTheDocumentedSymptomsEnvelope() {
        server.expect(requestTo("https://healix.test/api/symptoms/list"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess("""
                        {"count":2,"symptoms":["high_fever","cough"]}
                        """, MediaType.APPLICATION_JSON));

        HealixSymptomsResponse response = client.getSymptoms();

        assertEquals(2, response.count());
        assertEquals(List.of("high_fever", "cough"), response.symptoms());
        server.verify();
    }

    @Test
    void postsTheDocumentedSymptomsArray() throws Exception {
        server.expect(requestTo("https://healix.test/api/predict-symptoms"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(content().json("""
                        {"symptoms":["high_fever","cough"]}
                        """))
                .andRespond(withSuccess("""
                        {"status":"success","prediction":{"disease":"Cold","probability":0.4,"confidence":0.5}}
                        """, MediaType.APPLICATION_JSON));

        var response = client.predict(List.of("high_fever", "cough"));

        assertEquals("Cold", response.path("prediction").path("disease").asText());
        assertEquals(0.4, response.path("prediction").path("probability").asDouble());
        server.verify();
    }

    @Test
    void mapsAnUnavailableUpstreamToServiceUnavailable() {
        server.expect(requestTo("https://healix.test/health"))
                .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));

        ResponseStatusException error = assertThrows(ResponseStatusException.class, client::health);

        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, error.getStatusCode());
        server.verify();
    }

    @Test
    void rejectsAnEmptySymptomsResponseInsteadOfFabricatingItems() {
        server.expect(requestTo("https://healix.test/api/symptoms/list"))
                .andRespond(withSuccess("{\"count\":0,\"symptoms\":[]}", MediaType.APPLICATION_JSON));

        ResponseStatusException error = assertThrows(ResponseStatusException.class, client::getSymptoms);

        assertEquals(HttpStatus.BAD_GATEWAY, error.getStatusCode());
        server.verify();
    }
}
