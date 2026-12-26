package tn.esprit.sante.analyse.entities;

/** Module a l'origine d'une notification, avec la page a ouvrir (espace patient, sauf PHARMACIE_DEMANDE). */
public enum ModuleNotification {
    ANALYSES("/patient/resultats"),
    SANTE("/patient/sante"),
    SYMPTOMES("/patient/sante"),
    RENDEZ_VOUS("/patient/rendez-vous"),
    RENDEZ_VOUS_NUTRITION("/patient/rendez-vous/nutrition"),
    NUTRITION("/patient/nutrition/plans"),
    COACHING("/patient/coaching"),
    PHARMACIE("/patient/pharmacie/reservations"),
    /** Pour le pharmacien : un patient vient de faire une demande. */
    PHARMACIE_DEMANDE("/pharmacien/reservations");

    private final String page;

    ModuleNotification(String page) { this.page = page; }

    public String page() { return page; }
}
