package com.santea.servicesantequotidienne.healix;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

public record HealixPredictionRequest(
        @NotEmpty
        @Size(max = 131)
        List<@NotBlank @Size(max = 100) String> symptoms) {
}
