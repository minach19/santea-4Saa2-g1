package com.santea.servicesantequotidienne.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class SymptomeRequest {
    @NotBlank(message = "Le nom du symptôme est obligatoire")
    private String nomSymptome;
    private String description;
}