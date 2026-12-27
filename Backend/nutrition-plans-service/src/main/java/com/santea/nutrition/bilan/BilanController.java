package com.santea.nutrition.bilan;

import com.santea.nutrition.securite.Acces;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class BilanController {

    private final BilanService service;
    private final Acces acces;

    @GetMapping("/api/plans/patient/{patientId}/bilan")
    public Bilan bilan(@PathVariable Long patientId) {
        acces.lirePatient(patientId);
        return service.bilan(patientId);
    }
}
