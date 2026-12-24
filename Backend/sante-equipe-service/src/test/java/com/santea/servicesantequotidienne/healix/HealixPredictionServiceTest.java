package com.santea.servicesantequotidienne.healix;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class HealixPredictionServiceTest {
    private final HealixApiClient apiClient = mock(HealixApiClient.class);
    private final HealixPredictionHistoryRepository repository = mock(HealixPredictionHistoryRepository.class);
    private final ObjectMapper mapper = new ObjectMapper();
    private final HealixPredictionService service = new HealixPredictionService(apiClient, repository, mapper);

    @Test
    void persistsOnlyTheRealResponseAndSelectedSymptoms() throws Exception {
        ObjectNode result = mapper.createObjectNode();
        result.put("status", "success");
        result.putObject("prediction").put("disease", "Cold").put("probability", 0.4);
        when(apiClient.predict(List.of("high_fever", "cough"))).thenReturn(result);
        when(repository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        HealixPredictionHistoryResponse saved = service.predict(52L, List.of("high_fever", "cough"));

        assertEquals(List.of("high_fever", "cough"), saved.symptoms());
        assertEquals("Cold", saved.result().path("prediction").path("disease").asText());
        verify(repository).save(argThat(history -> history.getPatientId().equals(52L)
                && history.getSelectedSymptomsJson().equals("[\"high_fever\",\"cough\"]")
                && history.getResponseJson().contains("Cold")));
    }

    @Test
    void doesNotPersistWhenHealixIsUnavailable() {
        when(apiClient.predict(List.of("cough"))).thenThrow(
                new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE));

        assertThrows(ResponseStatusException.class, () -> service.predict(52L, List.of("cough")));

        verify(repository, never()).save(any());
    }

    @Test
    void rejectsEmptyAndDuplicateSelectionsBeforeCallingHealix() {
        ResponseStatusException empty = assertThrows(ResponseStatusException.class,
                () -> service.predict(52L, List.of()));
        ResponseStatusException duplicate = assertThrows(ResponseStatusException.class,
                () -> service.predict(52L, List.of("cough", "cough")));

        assertEquals(HttpStatus.BAD_REQUEST, empty.getStatusCode());
        assertEquals(HttpStatus.BAD_REQUEST, duplicate.getStatusCode());
        verifyNoInteractions(apiClient, repository);
    }

    @Test
    void returnsHistoryOnlyFromTheRequestedPatient() throws Exception {
        HealixPredictionHistory history = new HealixPredictionHistory(
                52L, "[\"cough\"]", "{\"status\":\"success\",\"prediction\":{\"disease\":\"Cold\"}}");
        when(repository.findTop50ByPatientIdOrderByCreatedAtDesc(52L)).thenReturn(List.of(history));

        List<HealixPredictionHistoryResponse> response = service.history(52L);

        assertEquals(1, response.size());
        assertEquals(List.of("cough"), response.get(0).symptoms());
        assertEquals("Cold", response.get(0).result().path("prediction").path("disease").asText());
        verify(repository).findTop50ByPatientIdOrderByCreatedAtDesc(52L);
    }
}
