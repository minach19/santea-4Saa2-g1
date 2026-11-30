package com.santea.nutrition.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.List;

@FeignClient(name = "coaching-service")
public interface CoachingClient {

    @GetMapping("/api/coaching/programmes")
    List<com.santea.nutrition.dto.ProgrammeSportifResponse> getProgrammesByPatient(
            @RequestParam("patientId") Long patientId
    );
}