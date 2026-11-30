package com.santea.nutrition.controller;

import com.santea.nutrition.dto.ProgrammeSportifResponse;
import com.santea.nutrition.service.CoachingCommunicationService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/plans/coaching")
public class CoachingCommunicationController {

    private final CoachingCommunicationService coachingService;

    public CoachingCommunicationController(
            CoachingCommunicationService coachingService) {
        this.coachingService = coachingService;
    }

    @GetMapping("/patient/{patientId}")
    public List<ProgrammeSportifResponse> getProgrammes(
            @PathVariable("patientId") Long patientId) {

        return coachingService.getProgrammesByPatient(patientId);
    }
}