package org.example.coaching.controller;

import lombok.RequiredArgsConstructor;
import org.example.coaching.dto.ObjectifSportifResponse;
import org.example.coaching.service.ProgrammeService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Communication synchrone Nutrition -> Coaching : objectifs sportifs actuels d'un patient.
 * Ouvert aux roles COACH, ADMIN et NUTRITIONNISTE (voir SecurityConfig), en lecture seule.
 * 200 avec une liste eventuellement vide.
 */
@RestController
@RequestMapping("/api/coaching/patients")
@RequiredArgsConstructor
public class ObjectifSportifController {

    private final ProgrammeService programmeService;

    @GetMapping("/{patientId}/objectifs")
    public List<ObjectifSportifResponse> objectifs(@PathVariable Long patientId) {
        return programmeService.objectifsDuPatient(patientId);
    }
}
