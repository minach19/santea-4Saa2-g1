package tn.esprit.sante.analyse.entities;

/** Module a l'origine d'une notification, avec la page a ouvrir (espace patient, sauf PHARMACIE_DEMANDE). */
public enum ModuleNotification {
    ANALYSES("/patient/resultats"),
    SANTE("/patient/sante"),
    SYMPTOMES("/patient/sante"),
    /** Detection precoce : les derniers jours changent par rapport aux habitudes du patient. */
    VIGILANCE("/patient/sante/tendances"),
    RENDEZ_VOUS("/patient/rendez-vous"),
    RENDEZ_VOUS_NUTRITION("/patient/rendez-vous/nutrition"),
    NUTRITION("/patient/nutrition/plans"),
    /** Bilan intelligent : calories et poids compares au plan. */
    NUTRITION_BILAN("/patient/nutrition"),
    COACHING("/patient/coaching"),
    PHARMACIE("/patient/pharmacie/reservations"),
    /** Pour le pharmacien : un patient vient de faire une demande. */
    PHARMACIE_DEMANDE("/pharmacien/reservations");

    private final String page;

    ModuleNotification(String page) { this.page = page; }

    public String page() { return page; }
}
