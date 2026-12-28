package com.santea.appointment.client;

import com.santea.appointment.dto.PatientSuivi;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;

import java.util.List;

/** Patients que l'administration a associes au medecin connecte (medecin traitant). */
@FeignClient(name = "user-equipe")
public interface SuiviClient {

    @GetMapping("/api/users/me/patients")
    List<PatientSuivi> mesPatients(@RequestHeader("Authorization") String authorization);
}
