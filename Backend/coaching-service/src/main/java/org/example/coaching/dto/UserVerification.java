package org.example.coaching.dto;

/**
 * Reponse de User Service a GET /api/users/{id}/verification?role=...
 * Types objets (et non primitifs) : un champ absent reste null, ce qui permet de
 * distinguer une reponse incomplete d'une vraie reponse negative.
 */
public record UserVerification(
        Long id,
        Boolean existe,
        Boolean actif,
        String role,
        Boolean roleValide
) {
}
