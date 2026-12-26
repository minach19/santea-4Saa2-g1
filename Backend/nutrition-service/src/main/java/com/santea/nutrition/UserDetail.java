package com.santea.nutrition;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@JsonIgnoreProperties(ignoreUnknown = true)
public record UserDetail(Long id, String nom, String prenom, String role, String specialite) {
    UserSummary summary() {
        return new UserSummary(id, nom, prenom, specialite);
    }
}
