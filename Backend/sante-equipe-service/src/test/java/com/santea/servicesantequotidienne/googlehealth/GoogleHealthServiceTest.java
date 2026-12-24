package com.santea.servicesantequotidienne.googlehealth;

import com.santea.servicesantequotidienne.client.UserClient;
import com.santea.servicesantequotidienne.repository.JourneeSanteRepository;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class GoogleHealthServiceTest {
    private final GoogleHealthConnectionRepository connections = mock(GoogleHealthConnectionRepository.class);
    private final GoogleHealthOAuthStateRepository states = mock(GoogleHealthOAuthStateRepository.class);
    private final GoogleHealthDailyDataRepository days = mock(GoogleHealthDailyDataRepository.class);
    private final JourneeSanteRepository journees = mock(JourneeSanteRepository.class);
    private final UserClient users = mock(UserClient.class);
    private final GoogleHealthService service = new GoogleHealthService(connections, states, days, journees, users,
            false, "", "", "", "http://localhost:4201", "https://health.googleapis.com/v4", "");

    @Test
    void resolvesEachAuthenticatedPatientToTheirOwnSanteaId() {
        when(users.rechercherParEmail("one@example.test", "Bearer token-one"))
                .thenReturn(Map.of("id", 21, "role", "PATIENT"));
        when(users.rechercherParEmail("two@example.test", "Bearer token-two"))
                .thenReturn(Map.of("id", 34, "role", "PATIENT"));

        assertEquals(21L, service.patientId(jwt("one@example.test"), "Bearer token-one"));
        assertEquals(34L, service.patientId(jwt("two@example.test"), "Bearer token-two"));
        verify(users).rechercherParEmail("one@example.test", "Bearer token-one");
        verify(users).rechercherParEmail("two@example.test", "Bearer token-two");
    }

    @Test
    void rejectsAuthenticatedProfilesThatAreNotPatients() {
        when(users.rechercherParEmail("doctor@example.test", "Bearer doctor"))
                .thenReturn(Map.of("id", 55, "role", "MEDECIN"));
        assertThrows(ResponseStatusException.class,
                () -> service.patientId(jwt("doctor@example.test"), "Bearer doctor"));
    }

    private static Jwt jwt(String email) {
        return Jwt.withTokenValue("test-token").header("alg", "none")
                .claim("email", email).build();
    }
}
