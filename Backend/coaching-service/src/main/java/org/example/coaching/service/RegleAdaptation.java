package org.example.coaching.service;

import org.example.coaching.dto.PlanNutritionnelResponse;
import org.example.coaching.dto.RepasPlanifieResponse;
import org.example.coaching.entity.CategorieRegime;
import org.example.coaching.entity.IntensiteSeance;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Objects;

/**
 * Regle metier : adapter l'activite physique au regime alimentaire selon l'objectif nutritionnel.
 * Fonction pure (aucun appel reseau, aucune base) : testee seule.
 */
public final class RegleAdaptation {

    /** En dessous, l'apport ne permet pas un effort intense sans risque (fatigue, hypoglycemie). */
    static final int CALORIES_MINIMUM_EFFORT_INTENSE = 1500;

    /** Resultat de la regle, avant enregistrement. */
    public record Adaptation(
            CategorieRegime categorie,
            IntensiteSeance intensite,
            int seancesParSemaine,
            Integer caloriesJournalieres,
            String recommandation
    ) {
    }

    private RegleAdaptation() {
    }

    public static Adaptation appliquer(PlanNutritionnelResponse plan) {
        CategorieRegime categorie = categorie(plan.objectifNutritionnel());
        Integer calories = calories(plan.repas());

        IntensiteSeance intensite;
        int seances;
        String conseil;
        switch (categorie) {
            case PERTE_DE_POIDS -> {
                intensite = IntensiteSeance.MODEREE;
                seances = 5;
                conseil = "Cardio et endurance (marche rapide, velo, natation), 45 min par seance, "
                        + "intensite moderee ; eviter les seances intenses a jeun.";
            }
            case PRISE_DE_MASSE -> {
                intensite = IntensiteSeance.ELEVEE;
                seances = 4;
                conseil = "Renforcement musculaire progressif, 60 min par seance, intensite elevee ; "
                        + "48 h de recuperation entre deux seances du meme groupe musculaire, "
                        + "collation proteinee apres l'effort.";
            }
            case SANTE_METABOLIQUE -> {
                intensite = IntensiteSeance.FAIBLE;
                seances = 5;
                conseil = "Endurance douce et reguliere (marche, velo d'appartement), 30 min par seance, "
                        + "intensite faible ; verifier la glycemie et la tension avant l'effort.";
            }
            default -> {
                intensite = IntensiteSeance.MODEREE;
                seances = 3;
                conseil = "Programme mixte cardio et renforcement, 45 min par seance, intensite moderee.";
            }
        }

        if (calories != null && calories < CALORIES_MINIMUM_EFFORT_INTENSE && intensite == IntensiteSeance.ELEVEE) {
            intensite = IntensiteSeance.MODEREE;
            conseil += " Apport du plan faible (" + calories + " kcal par jour) : intensite limitee a moderee.";
        } else if (calories != null) {
            conseil += " Apport du plan : " + calories + " kcal par jour.";
        }
        return new Adaptation(categorie, intensite, seances, calories, conseil);
    }

    /** Famille d'objectif, par mots-cles (accents et majuscules ignores). */
    static CategorieRegime categorie(String objectif) {
        String texte = sansAccent(objectif);
        // "perte de masse grasse" est une perte de poids : les mots de perte passent avant "masse"
        if (contient(texte, "perte", "perdre", "maigr", "minc", "surpoids", "obesit")) {
            return CategorieRegime.PERTE_DE_POIDS;
        }
        if (contient(texte, "masse", "muscl", "prise de poids", "grossir")) {
            return CategorieRegime.PRISE_DE_MASSE;
        }
        if (contient(texte, "poids")) {
            return CategorieRegime.PERTE_DE_POIDS;
        }
        if (contient(texte, "diab", "glyc", "sucre", "cholest", "tension", "hypertension", "cardi")) {
            return CategorieRegime.SANTE_METABOLIQUE;
        }
        return CategorieRegime.EQUILIBRE;
    }

    /** Somme des calories estimees ; null si aucun repas ne les donne. */
    static Integer calories(List<RepasPlanifieResponse> repas) {
        if (repas == null) {
            return null;
        }
        List<Integer> valeurs = repas.stream()
                .filter(Objects::nonNull)
                .map(RepasPlanifieResponse::caloriesEstimees)
                .filter(c -> c != null && c > 0)
                .toList();
        return valeurs.isEmpty() ? null : valeurs.stream().mapToInt(Integer::intValue).sum();
    }

    private static boolean contient(String texte, String... mots) {
        for (String mot : mots) {
            if (texte.contains(mot)) {
                return true;
            }
        }
        return false;
    }

    private static String sansAccent(String texte) {
        if (texte == null) {
            return "";
        }
        return Normalizer.normalize(texte, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT);
    }
}
