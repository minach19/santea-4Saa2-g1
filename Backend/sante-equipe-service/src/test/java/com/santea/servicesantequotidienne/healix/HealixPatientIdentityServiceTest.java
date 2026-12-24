package com.santea.servicesantequotidienne.healix;

import com.santea.servicesantequotidienne.client.UserClient;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class HealixPatientIdentityServiceTest {
    private final UserClient users = mock(UserClient.class);
    private final HealixPatientIdentityService service = new HealixPatientIdentityService(users);

    @Test
    void resolvesTheAuthenticatedPatientIdAndForwardsAuthorization() {
        when(users.rechercherParEmail("patient@example.test", "Bearer patient-token"))
                .thenReturn(Map.of("id", 81, "role", "PATIENT"));

        assertEquals(81L, service.patientId(jwt("patient@example.test"), "Bearer patient-token"));
        verify(users).rechercherParEmail("patient@example.test", "Bearer patient-token");
    }

    @Test
    void rejectsNonPatientAccounts() {
        when(users.rechercherParEmail("doctor@example.test", "Bearer token"))
                .thenReturn(Map.of("id", 10, "role", "MEDECIN"));

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.patientId(jwt("doctor@example.test"), "Bearer token"));

        assertEquals(HttpStatus.FORBIDDEN, error.getStatusCode());
    }

    private static Jwt jwt(String email) {
        return Jwt.withTokenValue("test-token").header("alg", "none").claim("email", email).build();
    }
}
