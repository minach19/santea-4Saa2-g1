package org.example.coaching.service;

import feign.FeignException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.coaching.client.NutritionClient;
import org.example.coaching.dto.PlanNutritionnelResponse;
import org.example.coaching.exception.NutritionAccesRefuseException;
import org.example.coaching.exception.NutritionServiceIndisponibleException;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Consulte les plans nutritionnels du patient d'un programme aupres de Nutrition Service.
 * Seul endroit de Coaching qui appelle Nutrition : les lectures de programmes utilisees par Nutrition
 * (GET /api/coaching/programmes?patientId=...) n'y passent jamais, donc pas de boucle d'appels.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PlanNutritionnelService {

    private static final String BEARER = "Bearer ";

    private final ProgrammeService programmeService;
    private final NutritionClient nutritionClient;

    /**
     * @param autorisation en-tete Authorization recu ; seul un jeton Bearer est transmis a Nutrition,
     *                     qui reste seul juge des droits
     */
    public List<PlanNutritionnelResponse> plansDuProgramme(Long programmeId, String autorisation) {
        // 404 si le programme n'existe pas ; la transaction est terminee avant l'appel a Nutrition
        Long patientId = programmeService.trouverParId(programmeId).patientId();
        List<PlanNutritionnelResponse> plans = interroger(patientId, jetonBearer(autorisation));
        if (plans == null || plans.stream().anyMatch(p -> p == null || !patientId.equals(p.patientId()))) {
            // Ne jamais afficher les donnees de sante d'un autre patient
            log.warn("Reponse inexploitable de Nutrition Service (programme={})", programmeId);
            throw new NutritionServiceIndisponibleException(null);
        }
        return plans;
    }

    private List<PlanNutritionnelResponse> interroger(Long patientId, String jeton) {
        try {
            return nutritionClient.plansDuPatient(patientId, jeton);
        } catch (FeignException e) {
            // Le message Feign n'est pas journalise : il peut contenir un extrait de la reponse
            log.warn("Appel a Nutrition Service en echec : {} (statut {})", e.getClass().getSimpleName(), e.status());
            if (e.status() == 401 || e.status() == 403) {
                throw new NutritionAccesRefuseException(e.status() == 401, e);
            }
            // absent d'Eureka, connexion refusee, delai depasse, autre 4xx/5xx, JSON illisible
            throw new NutritionServiceIndisponibleException(e);
        }
    }

    private static String jetonBearer(String autorisation) {
        boolean bearer = autorisation != null
                && autorisation.regionMatches(true, 0, BEARER, 0, BEARER.length());
        return bearer ? autorisation : null;
    }
}
