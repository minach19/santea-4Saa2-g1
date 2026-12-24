package com.santea.nutrition.dto;

import com.santea.nutrition.enums.StatutPlan;
import lombok.Data;

import java.time.LocalDate;
import java.util.List;

@Data
public class PlanNutritionnelResponse {

    private Long id;
    private Long patientId;
    private Long nutritionistId;
    private String titre;
    private String description;
    private LocalDate dateDebut;
    private LocalDate dateFin;
    private String objectifNutritionnel;
    private StatutPlan statut;

    private List<RepasPlanifieResponse> repas;
}