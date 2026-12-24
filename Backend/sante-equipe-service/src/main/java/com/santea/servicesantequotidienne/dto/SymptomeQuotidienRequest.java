package com.santea.servicesantequotidienne.dto;

import lombok.Data;
import java.time.LocalDate;

@Data
public class SymptomeQuotidienRequest {
    private Long userId;
    private Long journeeSanteId;
    private Long symptomeId;
    private String intensite;
    private LocalDate date;
}