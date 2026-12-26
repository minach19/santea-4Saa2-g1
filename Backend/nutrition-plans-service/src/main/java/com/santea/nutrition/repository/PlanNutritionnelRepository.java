package com.santea.nutrition.repository;

import com.santea.nutrition.entities.PlanNutritionnel;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

@Repository
public interface PlanNutritionnelRepository
        extends JpaRepository<PlanNutritionnel, Long> {

    List<PlanNutritionnel> findByPatientId(Long patientId);

    List<PlanNutritionnel> findByNutritionistId(Long nutritionistId);

    List<PlanNutritionnel> findByDateDebutBetween(
            LocalDate dateDebut, LocalDate dateFin);
}