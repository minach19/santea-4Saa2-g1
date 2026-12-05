package tn.esprit.sante.analyse.dto;

/** Champs utiles du User renvoye par user-service (pas de copie de l'entite). */
public record UserDto(
        Long id,
        String nom,
        String prenom,
        String email,
        String role,
        String statut) {}
