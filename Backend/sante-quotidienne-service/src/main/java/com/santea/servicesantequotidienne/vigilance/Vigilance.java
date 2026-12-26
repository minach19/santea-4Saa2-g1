package com.santea.servicesantequotidienne.vigilance;

import java.time.LocalDate;
import java.util.List;

/**
 * Resultat montre au patient. Ce n'est pas un diagnostic : il compare seulement ses mesures a ses propres habitudes.
 *
 * @param score            0 a 100, ou null s'il n'y a pas encore assez de jours pour comparer
 * @param signaux          raisons du score, de la plus forte a la plus faible
 * @param urgence          symptome recent qui demande de ne pas attendre, quel que soit le score
 * @param joursRecents     jours remplis pendant la periode recente
 * @param joursHabituels   jours remplis pendant la periode de comparaison
 */
public record Vigilance(NiveauVigilance niveau, Integer score, LocalDate date, List<Signal> signaux, String conseil,
                        boolean urgence, int joursRecents, int joursRecentsRequis, int joursHabituels, int joursHabituelsRequis) {

    public record Signal(String code, String titre, String detail, int points) { }
}
