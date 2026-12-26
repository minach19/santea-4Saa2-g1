package com.santea.servicesantequotidienne.dto;

import lombok.Data;
import java.time.LocalDate;

@Data
public class JourneeSanteRequest {
    private Long userId;
    private LocalDate date;
    private Float poids;
    private Float taille;
    private Integer tensionSystolique;
    private Integer tensionDiastolique;
    private Integer step;
    private String sommeil;
    private String activitePhysique;
    private Integer eauBue;
    private Integer calories;
    private String stress;
    private String humeur;
    private String alimentation;
}