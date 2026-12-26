
package com.santea.nutrition.service;

import com.santea.nutrition.dto.RepasPlanifieRequest;
import com.santea.nutrition.dto.RepasPlanifieResponse;
import com.santea.nutrition.entities.PlanNutritionnel;
import com.santea.nutrition.entities.RepasPlanifie;
import com.santea.nutrition.exception.ResourceNotFoundException;
import com.santea.nutrition.repository.PlanNutritionnelRepository;
import com.santea.nutrition.repository.RepasPlanifieRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class RepasPlanifieService {

    private final RepasPlanifieRepository repasRepository;

    private final PlanNutritionnelRepository planRepository;

    // CREATE
    public RepasPlanifieResponse create(
            Long planId, RepasPlanifieRequest request) {

        PlanNutritionnel plan = planRepository
                .findById(planId)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Plan nutritionnel introuvable : " + planId));

        RepasPlanifie repas = new RepasPlanifie();

        remplirRepas(repas, request);

        repas.setPlan(plan);

        plan.getRepas().add(repas);

        return toResponse(repasRepository.save(repas));
    }

    // READ ALL
    @Transactional(readOnly = true)
    public List<RepasPlanifieResponse> findAll() {

        return repasRepository.findAll()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // READ BY ID
    @Transactional(readOnly = true)
    public RepasPlanifieResponse findById(Long id) {

        return toResponse(getRepas(id));
    }

    // READ BY PLAN
    @Transactional(readOnly = true)
    public List<RepasPlanifieResponse> findByPlan(Long planId) {

        if (!planRepository.existsById(planId)) {
            throw new ResourceNotFoundException(
                    "Plan nutritionnel introuvable : " + planId);
        }

        return repasRepository.findByPlan_Id(planId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // UPDATE
    public RepasPlanifieResponse update(
            Long id, RepasPlanifieRequest request) {

        RepasPlanifie repas = getRepas(id);

        remplirRepas(repas, request);

        return toResponse(repasRepository.save(repas));
    }

    // DELETE
    public void delete(Long id) {

        RepasPlanifie repas = getRepas(id);

        repas.getPlan().getRepas().remove(repas);
    }

    private RepasPlanifie getRepas(Long id) {

        return repasRepository.findById(id)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Repas introuvable : " + id));
    }

    private void remplirRepas(
            RepasPlanifie repas,
            RepasPlanifieRequest request) {

        repas.setNomRepas(request.getNomRepas());
        repas.setTypeRepas(request.getTypeRepas());
        repas.setDescription(request.getDescription());
        repas.setCaloriesEstimees(
                request.getCaloriesEstimees());
        repas.setHeurePrevue(request.getHeurePrevue());
    }

    private RepasPlanifieResponse toResponse(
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