package com.santea.nutrition.dto;

import com.santea.nutrition.enums.TypeRepas;
import jakarta.validation.constraints.*;
import lombok.Data;

import java.time.LocalTime;

@Data
public class RepasPlanifieRequest {

    @NotBlank
    @Size(max = 255)
    private String nomRepas;

    @NotNull
    private TypeRepas typeRepas;

    @Size(max = 2000)
    private String description;

    @NotNull
    @PositiveOrZero
    private Integer caloriesEstimees;

    @NotNull
    private LocalTime heurePrevue;
}