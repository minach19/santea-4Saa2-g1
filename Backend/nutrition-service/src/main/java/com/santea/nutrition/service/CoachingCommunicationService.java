package com.santea.nutrition.service;

import com.santea.nutrition.client.CoachingClient;
import com.santea.nutrition.dto.ProgrammeSportifResponse;
import feign.FeignException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class CoachingCommunicationService {

    private final CoachingClient coachingClient;

    public CoachingCommunicationService(CoachingClient coachingClient) {
        this.coachingClient = coachingClient;
    }

    public List<ProgrammeSportifResponse> getProgrammesByPatient(Long patientId) {

        try {
            return coachingClient.getProgrammesByPatient(patientId);

        } catch (FeignException e) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Impossible de consulter les programmes sportifs",
                    e
            );
        }
    }
}