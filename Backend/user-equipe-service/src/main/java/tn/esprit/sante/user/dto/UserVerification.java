package tn.esprit.sante.user.dto;

import tn.esprit.sante.user.entities.Role;

/**
 * Reponse de GET /api/users/{id}/verification?role=PATIENT
 * Utilisee par les autres microservices (OpenFeign) avant de creer leurs donnees.
 */
public record UserVerification(
        Long id,
        boolean existe,
        boolean actif,
        Role role,
        boolean roleValide) {}
