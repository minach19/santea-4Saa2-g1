package org.example.coaching.entity;

/**
 * Statut d'une seance (enumeration, pas une entite).
 * Remplace l'ancien booleen "terminee" : terminee = true correspond a REALISEE.
 */
public enum StatutSeance {
    PLANIFIEE,
    REALISEE,
    ANNULEE
}
