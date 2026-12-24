package tn.esprit.sante.user.entities;

/** Ce que chaque utilisateur a le droit de faire dans SANTEA. */
public enum Permission {
    // Patient
    PRENDRE_RDV,
    CREER_JOURNAL_SANTE,
    CONSULTER_SES_DONNEES,
    // Medecin
    GERER_RDV,
    CREER_CONSULTATION,
    DEMANDER_ANALYSE,
    // Nutritionniste
    CREER_PLAN_NUTRITIONNEL,
    // Coach
    CREER_PROGRAMME_SPORTIF,
    // Pharmacien
    GERER_STOCK_PHARMACIE,
    // Admin
    GERER_UTILISATEURS,
    CONSULTER_STATISTIQUES
}