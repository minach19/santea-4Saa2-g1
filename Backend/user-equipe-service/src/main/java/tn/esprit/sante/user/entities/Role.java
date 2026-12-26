package tn.esprit.sante.user.entities;

import java.util.Set;

/** Les acteurs de SANTEA : un role = un ensemble de permissions. */
public enum Role {
    PATIENT(Set.of(Permission.PRENDRE_RDV, Permission.CREER_JOURNAL_SANTE,
            Permission.CONSULTER_SES_DONNEES)),
    MEDECIN(Set.of(Permission.GERER_RDV, Permission.CREER_CONSULTATION,
            Permission.DEMANDER_ANALYSE)),
    NUTRITIONNISTE(Set.of(Permission.CREER_PLAN_NUTRITIONNEL)),
    COACH(Set.of(Permission.CREER_PROGRAMME_SPORTIF)),
    PHARMACIEN(Set.of(Permission.GERER_STOCK_PHARMACIE)),
    ADMIN(Set.of(Permission.GERER_UTILISATEURS, Permission.CONSULTER_STATISTIQUES));

    private final Set<Permission> permissions;

    Role(Set<Permission> permissions) {
        this.permissions = permissions;
    }

    public Set<Permission> getPermissions() {
        return permissions;
    }
}