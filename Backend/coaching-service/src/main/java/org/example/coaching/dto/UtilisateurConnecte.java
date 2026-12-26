package org.example.coaching.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/** Identifiant de l'utilisateur connecte (GET /api/users/me). */
@JsonIgnoreProperties(ignoreUnknown = true)
public record UtilisateurConnecte(Long id) {
}
