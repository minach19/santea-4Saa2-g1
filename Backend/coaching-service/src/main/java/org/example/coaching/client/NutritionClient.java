package org.example.coaching.client;

import org.example.coaching.dto.PlanNutritionnelResponse;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.http.HttpHeaders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;

import java.util.List;

/**
 * Communication synchrone Coaching -> Nutrition Service (OpenFeign), en lecture seule.
 * "nutrition-service" est le nom Eureka de Nutrition : son adresse est trouvee dynamiquement.
 */
@FeignClient(name = "nutrition-service")
public interface NutritionClient {

    /**
     * Plans d'un patient, liste vide s'il n'en a pas.
     * @param autorisation jeton de l'appelant ("Bearer ..."), transmis tel quel ; null = en-tete absent
     */
    @GetMapping("/api/plans/patient/{patientId}")
    List<PlanNutritionnelResponse> plansDuPatient(
            @PathVariable("patientId") Long patientId,
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String autorisation);

    /**
     * Un plan nutritionnel avec ses repas : objectif nutritionnel et calories servent
     * a adapter le programme sportif (appele a la reception de NutritionPlanCreated / Updated).
     */
    @GetMapping("/api/plans/{id}")
    PlanNutritionnelResponse plan(@PathVariable("id") Long id);
}
