
package com.santea.nutrition.service;

import com.santea.nutrition.dto.PlanNutritionnelRequest;
import com.santea.nutrition.dto.PlanNutritionnelResponse;
import com.santea.nutrition.dto.RepasPlanifieResponse;
import com.santea.nutrition.entities.PlanNutritionnel;
import com.santea.nutrition.entities.RepasPlanifie;
import com.santea.nutrition.enums.StatutPlan;
import com.santea.nutrition.exception.ResourceNotFoundException;
import com.santea.nutrition.messaging.NotificationEvent;
import com.santea.nutrition.repository.PlanNutritionnelRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class PlanNutritionnelService {

    private final PlanNutritionnelRepository planRepository;
    private final ApplicationEventPublisher eventPublisher;

    // CREATE
    public PlanNutritionnelResponse create(
            PlanNutritionnelRequest request) {

        verifierDates(request.getDateDebut(),
                request.getDateFin());

        PlanNutritionnel plan = new PlanNutritionnel();

        remplirPlan(plan, request);

        PlanNutritionnel enregistre = planRepository.save(plan);
        prevenirPatient(enregistre, null);
        return toResponse(enregistre);
    }

    // READ ALL
    @Transactional(readOnly = true)
    public List<PlanNutritionnelResponse> findAll() {

        return planRepository.findAll()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // READ BY ID
    @Transactional(readOnly = true)
    public PlanNutritionnelResponse findById(Long id) {

        return toResponse(getPlan(id));
    }

    // UPDATE
    public PlanNutritionnelResponse update(
            Long id, PlanNutritionnelRequest request) {

        PlanNutritionnel plan = getPlan(id);

        verifierDates(request.getDateDebut(),
                request.getDateFin());

        StatutPlan ancienStatut = plan.getStatut();
        remplirPlan(plan, request);

        PlanNutritionnel enregistre = planRepository.save(plan);
        prevenirPatient(enregistre, ancienStatut);
        return toResponse(enregistre);
    }

    // DELETE
    public void delete(Long id) {

        PlanNutritionnel plan = getPlan(id);

        planRepository.delete(plan);
    }

    // Recherche par patient
    @Transactional(readOnly = true)
    public List<PlanNutritionnelResponse> findByPatient(
            Long patientId) {

        return planRepository.findByPatientId(patientId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // Recherche par nutritionniste
    @Transactional(readOnly = true)
    public List<PlanNutritionnelResponse> findByNutritionist(
            Long nutritionistId) {

        return planRepository
                .findByNutritionistId(nutritionistId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // Recherche par periode
    @Transactional(readOnly = true)
    public List<PlanNutritionnelResponse> findByPeriode(
            LocalDate debut, LocalDate fin) {

        verifierDates(debut, fin);

        return planRepository
                .findByDateDebutBetween(debut, fin)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // Previent le patient quand un plan devient actif ou change ; un brouillon reste invisible
    private void prevenirPatient(PlanNutritionnel plan, StatutPlan ancienStatut) {
        if (plan.getStatut() != StatutPlan.ACTIF || plan.getPatientId() == null) {
            return;
        }
        boolean nouveau = ancienStatut != StatutPlan.ACTIF;
        eventPublisher.publishEvent(NotificationEvent.de(plan.getPatientId(), "NUTRITION",
                nouveau ? "Nouveau plan nutritionnel" : "Plan nutritionnel mis à jour",
                plan.getTitre() + (nouveau
                        ? " : votre plan est disponible."
                        : " : votre plan a été modifié.")));
    }

    // Recherche interne d'un plan
    private PlanNutritionnel getPlan(Long id) {

        return planRepository.findById(id)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Plan nutritionnel introuvable : " + id));
    }

    // Regle metier : validation des dates
    private void verifierDates(LocalDate debut, LocalDate fin) {

        if (debut == null || fin == null || fin.isBefore(debut)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "La date de fin doit etre superieure ou egale a la date de debut"
            );
        }
    }

    // Remplir les attributs du plan
    private void remplirPlan(
            PlanNutritionnel plan,
            PlanNutritionnelRequest request) {

        plan.setPatientId(request.getPatientId());
        plan.setNutritionistId(request.getNutritionistId());
        plan.setTitre(request.getTitre());
        plan.setDescription(request.getDescription());
        plan.setDateDebut(request.getDateDebut());
        plan.setDateFin(request.getDateFin());
        plan.setObjectifNutritionnel(
                request.getObjectifNutritionnel());

        plan.setStatut(request.getStatut() != null
                ? request.getStatut()
                : StatutPlan.BROUILLON);
    }

    // Conversion Entity vers DTO
    private PlanNutritionnelResponse toResponse(
            PlanNutritionnel plan) {

        PlanNutritionnelResponse response =
                new PlanNutritionnelResponse();

        response.setId(plan.getId());
        response.setPatientId(plan.getPatientId());
        response.setNutritionistId(plan.getNutritionistId());
        response.setTitre(plan.getTitre());
        response.setDescription(plan.getDescription());
        response.setDateDebut(plan.getDateDebut());
        response.setDateFin(plan.getDateFin());
        response.setObjectifNutritionnel(
                plan.getObjectifNutritionnel());
        response.setStatut(plan.getStatut());

        response.setRepas(plan.getRepas()
                .stream()
                .map(this::toRepasResponse)
                .toList());

        return response;
    }

    private RepasPlanifieResponse toRepasResponse(
            RepasPlanifie repas) {

        RepasPlanifieResponse response =
                new RepasPlanifieResponse();

        response.setId(repas.getId());
        response.setPlanId(repas.getPlan().getId());
        response.setNomRepas(repas.getNomRepas());
        response.setTypeRepas(repas.getTypeRepas());
        response.setDescription(repas.getDescription());
        response.setCaloriesEstimees(
                repas.getCaloriesEstimees());
        response.setHeurePrevue(repas.getHeurePrevue());

        return response;
    }
}