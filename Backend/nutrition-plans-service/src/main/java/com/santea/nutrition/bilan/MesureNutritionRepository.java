package com.santea.nutrition.bilan;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.List;

public interface MesureNutritionRepository extends JpaRepository<MesureNutrition, Long> {

    List<MesureNutrition> findByPatientIdAndDateBetweenOrderByDate(Long patientId, LocalDate debut, LocalDate fin);

    @Modifying
    @Query("delete from MesureNutrition m where m.patientId = ?1")
    void effacer(Long patientId);
}
