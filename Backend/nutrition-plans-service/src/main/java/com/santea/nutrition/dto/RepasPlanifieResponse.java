package com.santea.nutrition.dto;

import com.santea.nutrition.enums.TypeRepas;
import lombok.Data;

import java.time.LocalTime;

@Data
public class RepasPlanifieResponse {

    private Long id;
    private Long planId;
    private String nomRepas;
    private TypeRepas typeRepas;
    private String description;
    private Integer caloriesEstimees;
    private LocalTime heurePrevue;
}