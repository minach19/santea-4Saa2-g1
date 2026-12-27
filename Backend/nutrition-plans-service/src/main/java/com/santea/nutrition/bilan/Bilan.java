package com.santea.nutrition.bilan;

import java.time.LocalDate;
import java.util.List;

/**
 * Bilan montre au patient : ce qu'il mange, ce que son corps semble depenser et ou va son poids. Ce n'est pas une prescription.
 *
 * @param apportMoyen    calories notees par jour, en moyenne
 * @param planCalories   total des repas du plan actif, ou null si le plan est absent ou incomplet
 * @param besoinEstime   calories qui garderaient le poids stable, d'apres ses propres saisies
 * @param kgParSemaine   0 si la variation ne se distingue pas des variations normales
 */
public record Bilan(Statut statut, int joursCalories, int joursCaloriesRequis, int pesees, int peseesRequises, int joursEntrePesees,
                    Integer apportMoyen, Integer planCalories, Integer besoinEstime, Double poidsActuel, Double kgParSemaine,
                    Double poidsPrevu, LocalDate datePrevue, String planTitre, List<Constat> constats, String conseil) {

    /** Du plus calme au plus eleve : l'ordre sert a savoir si la situation se degrade. */
    public enum Statut { INSUFFISANT, BONNE_VOIE, A_AJUSTER, ALERTE }

    public record Constat(String code, Statut niveau, String titre, String detail) { }
}
