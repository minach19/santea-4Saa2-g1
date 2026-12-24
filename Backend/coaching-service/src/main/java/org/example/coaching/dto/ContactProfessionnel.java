package org.example.coaching.dto;

/**
 * Reponse de User Service a GET /api/users/{id}/contact : de quoi ecrire au nutritionniste.
 * @param role texte (NUTRITIONNISTE, MEDECIN...) : un nouveau role de User Service reste lisible
 */
public record ContactProfessionnel(
        Long id,
        String prenom,
        String nom,
        String email,
        String role
) {
}
