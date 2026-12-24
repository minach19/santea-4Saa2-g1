package com.santea.nutrition.dto;

import com.santea.nutrition.enums.StatutPlan;
import jakarta.validation.constraints.*;
import lombok.Data;

import java.time.LocalDate;

@Data
public class PlanNutritionnelRequest {

    @NotNull
    @Positive
    private Long patientId;

    @NotNull
    @Positive
    private Long nutritionistId;

    @NotBlank
    @Size(max = 255)
    private String titre;

    @Size(max = 2000)
    private String description;

    @NotNull
    private LocalDate dateDebut;

    @NotNull
    private LocalDate dateFin;

    @NotBlank
    @Size(max = 255)
    private String objectifNutritionnel;

    private StatutPlan statut = StatutPlan.BROUILLON;
}
