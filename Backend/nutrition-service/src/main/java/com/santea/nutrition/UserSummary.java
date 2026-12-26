package com.santea.nutrition;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@JsonIgnoreProperties(ignoreUnknown = true)
public record UserSummary(Long id, String nom, String prenom, String specialite) {}
