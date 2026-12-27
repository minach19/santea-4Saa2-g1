package com.santea.nutrition.bilan;

import java.time.LocalDate;
import java.util.List;

/** Message de la sante quotidienne : toutes les mesures des 28 derniers jours d'un patient. */
public record MesuresRecues(Long patientId, List<Jour> jours) {
    public record Jour(LocalDate date, Integer calories, Double poids) { }
}
