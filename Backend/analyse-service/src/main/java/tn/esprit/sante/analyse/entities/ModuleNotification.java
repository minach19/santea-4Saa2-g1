package tn.esprit.sante.analyse.entities;

/** Module a l'origine d'une notification, avec la page du patient a ouvrir. */
public enum ModuleNotification {
    ANALYSES("/patient/resultats"),
    SANTE("/patient/sante"),
    SYMPTOMES("/patient/sante"),
    RENDEZ_VOUS("/patient/rendez-vous"),
    RENDEZ_VOUS_NUTRITION("/patient/rendez-vous/nutrition"),
    NUTRITION("/patient/nutrition/plans");

    private final String page;

    ModuleNotification(String page) { this.page = page; }

    public String page() { return page; }
}
