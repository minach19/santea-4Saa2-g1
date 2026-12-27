package com.santea.nutrition.repository;

import com.santea.nutrition.entities.PlanNutritionnel;
import com.santea.nutrition.entities.RepasPlanifie;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface RepasPlanifieRepository
        extends JpaRepository<RepasPlanifie, Long> {

    List<RepasPlanifie> findByPlan_Id(Long planId);

    @Query("select r.plan from RepasPlanifie r where r.id = ?1")
    Optional<PlanNutritionnel> planDuRepas(Long repasId);
}