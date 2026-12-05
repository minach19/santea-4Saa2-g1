package tn.esprit.sante.analyse.dto;

import jakarta.validation.constraints.NotBlank;

public record AnalyseRequest(
        @NotBlank String nom,
        String description,
        @NotBlank String unite) {}
