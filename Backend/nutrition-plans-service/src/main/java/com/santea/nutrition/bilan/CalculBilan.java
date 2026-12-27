package com.santea.nutrition.bilan;

import com.santea.nutrition.bilan.Bilan.Constat;
import com.santea.nutrition.bilan.Bilan.Statut;
import com.santea.nutrition.entities.PlanNutritionnel;
import com.santea.nutrition.entities.RepasPlanifie;
import com.santea.nutrition.enums.TypeRepas;

import java.text.Normalizer;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Estime le besoin reel du patient a partir de ses saisies : si le poids baisse, il depense plus que ce qu'il mange.
 * besoin = calories notees - (variation du poids par jour x 7700), un kilo de poids valant environ 7700 kcal.
 */
public final class CalculBilan {

    public static final int JOURS = 28;
    static final int CALORIES_REQUISES = 7;
    static final int PESEES_REQUISES = 5;
    static final int JOURS_ENTRE_PESEES = 10;
    private static final double KCAL_PAR_KG = 7700;
    /** Au-dela, une prevision en ligne droite n'a plus de sens. */
    private static final int PREVISION_MAX_JOURS = 56;
    private static final int APPORT_TRES_BAS = 1200;

    enum Objectif { PERTE, PRISE, MAINTIEN, INCONNU }

    private CalculBilan() { }

    /** @param plan plan actif, ou null */
    public static Bilan calculer(List<MesureNutrition> mesures, PlanNutritionnel plan, LocalDate aujourdhui) {
        // La journee en cours n'est pas finie : ses calories fausseraient la moyenne.
        List<Integer> calories = mesures.stream().filter(m -> m.getDate().isBefore(aujourdhui))
                .map(MesureNutrition::getCalories).filter(c -> c != null && c > 0).toList();
        List<MesureNutrition> pesees = mesures.stream().filter(m -> m.getPoids() != null && m.getPoids() > 0)
                .sorted(Comparator.comparing(MesureNutrition::getDate)).toList();
        long etendue = pesees.isEmpty() ? 0 : ChronoUnit.DAYS.between(pesees.get(0).getDate(), pesees.get(pesees.size() - 1).getDate());
        Integer prevues = caloriesDuPlan(plan);
        String titre = plan == null ? null : plan.getTitre();
        if (calories.size() < CALORIES_REQUISES || pesees.size() < PESEES_REQUISES || etendue < JOURS_ENTRE_PESEES)
            return new Bilan(Statut.INSUFFISANT, calories.size(), CALORIES_REQUISES, pesees.size(), PESEES_REQUISES,
                    JOURS_ENTRE_PESEES, null, prevues, null, null, null, null, null, titre, List.of(), null);

        double apport = calories.stream().mapToInt(Integer::intValue).average().orElseThrow();
        Tendance t = tendance(pesees, aujourdhui);
        double semaine = t.parJour() * 7;
        double besoin = apport - t.parJour() * KCAL_PAR_KG;
        // Hors de ces bornes, les saisies sont surement incompletes : mieux vaut ne rien annoncer.
        Integer besoinAffiche = besoin < 1000 || besoin > 5000 ? null : (int) Math.round(besoin / 50) * 50;
        LocalDate fin = plan == null || plan.getDateFin() == null ? aujourdhui.plusDays(28) : plan.getDateFin();
        if (fin.isAfter(aujourdhui.plusDays(PREVISION_MAX_JOURS))) fin = aujourdhui.plusDays(PREVISION_MAX_JOURS);
        double prevu = t.poids() + t.parJour() * ChronoUnit.DAYS.between(aujourdhui, fin);

        List<Constat> constats = new ArrayList<>();
        if (semaine < -0.01 * t.poids())
            constats.add(new Constat("PERTE_RAPIDE", Statut.ALERTE, "Votre poids baisse vite",
                    "Environ " + fr(-semaine) + " kg par semaine, soit plus de 1 % de votre poids."));
        if (apport < APPORT_TRES_BAS)
            constats.add(new Constat("APPORT_TRES_BAS", Statut.ALERTE, "Vos calories notées sont très basses",
                    Math.round(apport) + " kcal par jour en moyenne. Vérifiez que tous vos repas sont notés."));
        double ecart = prevues == null ? 0 : apport / prevues - 1;
        if (Math.abs(ecart) > 0.10)
            constats.add(new Constat("ECART_PLAN", ecart < -0.30 ? Statut.ALERTE : Statut.A_AJUSTER,
                    ecart < 0 ? "Vous mangez moins que votre plan" : "Vous mangez plus que votre plan",
                    Math.round(apport) + " kcal par jour en moyenne, contre " + prevues + " prévues ("
                            + (ecart > 0 ? "+" : "−") + Math.round(Math.abs(ecart) * 100) + " %)."));
        else if (prevues != null)
            constats.add(new Constat("PLAN_SUIVI", Statut.BONNE_VOIE, "Vous suivez votre plan",
                    Math.round(apport) + " kcal par jour en moyenne, pour " + prevues + " prévues."));
        objectif(plan, semaine, prevues != null && Math.abs(ecart) <= 0.10, constats);
        constats.sort(Comparator.comparing(Constat::niveau).reversed());

        Statut statut = constats.stream().map(Constat::niveau).max(Comparator.naturalOrder()).orElse(Statut.BONNE_VOIE);
        return new Bilan(statut, calories.size(), CALORIES_REQUISES, pesees.size(), PESEES_REQUISES, JOURS_ENTRE_PESEES,
                (int) Math.round(apport), prevues, besoinAffiche, arrondi(t.poids()), arrondi(semaine), arrondi(prevu), fin,
                titre, List.copyOf(constats), conseil(statut, constats));
    }

    /** Dit si le poids va dans le sens voulu et, sinon, si la cause est plutot le plan ou son suivi. */
    private static void objectif(PlanNutritionnel plan, double semaine, boolean planSuivi, List<Constat> constats) {
        Objectif o = lireObjectif(plan);
        if (o == Objectif.INCONNU) return;
        boolean stable = Math.abs(semaine) < 0.1;
        boolean atteint = switch (o) {
            case PERTE -> !stable && semaine < 0;
            case PRISE -> !stable && semaine > 0;
            default -> Math.abs(semaine) < 0.25;
        };
        String evolution = stable ? "Votre poids reste stable"
                : "Votre poids " + (semaine < 0 ? "baisse" : "augmente") + " d'environ " + fr(Math.abs(semaine)) + " kg par semaine";
        String voulu = switch (o) { case PERTE -> "une perte de poids"; case PRISE -> "une prise de poids"; default -> "un poids stable"; };
        if (atteint) constats.add(new Constat("OBJECTIF_OK", Statut.BONNE_VOIE, "Votre poids va dans le bon sens", evolution + ", comme prévu."));
        else constats.add(new Constat(planSuivi ? "PLAN_A_ADAPTER" : "OBJECTIF_LOIN", Statut.A_AJUSTER,
                planSuivi ? "Le plan est peut-être à adapter" : "Votre poids ne suit pas encore l'objectif",
                evolution + ", alors que le plan vise " + voulu + (planSuivi ? ". Pourtant, vous suivez bien les calories prévues." : ".")));
    }

    private static String conseil(Statut statut, List<Constat> constats) {
        if (statut == Statut.BONNE_VOIE) return "Continuez à noter vos repas et votre poids.";
        if (statut == Statut.ALERTE) return "Ne changez pas votre alimentation seul : parlez-en vite à votre nutritionniste ou à votre médecin.";
        return constats.stream().anyMatch(c -> c.code().equals("PLAN_A_ADAPTER"))
                ? "Montrez ce bilan à votre nutritionniste : lui seul peut adapter le plan."
                : "Essayez de vous rapprocher de votre plan. Si c'est difficile, parlez-en à votre nutritionniste.";
    }

    /** Null si un repas principal manque ou si un repas n'a pas de calories : le total serait trompeur. */
    static Integer caloriesDuPlan(PlanNutritionnel plan) {
        if (plan == null) return null;
        List<RepasPlanifie> repas = plan.getRepas();
        Set<TypeRepas> types = repas.stream().map(RepasPlanifie::getTypeRepas).filter(t -> t != null)
                .collect(Collectors.toCollection(() -> EnumSet.noneOf(TypeRepas.class)));
        if (!types.containsAll(EnumSet.of(TypeRepas.PETIT_DEJEUNER, TypeRepas.DEJEUNER, TypeRepas.DINER))) return null;
        if (repas.stream().anyMatch(r -> r.getCaloriesEstimees() == null || r.getCaloriesEstimees() <= 0)) return null;
        // Plusieurs plats du meme type sont des choix possibles, sauf les collations qui s'ajoutent.
        double total = types.stream().mapToDouble(type -> {
            var c = repas.stream().filter(r -> r.getTypeRepas() == type).mapToInt(RepasPlanifie::getCaloriesEstimees);
            return type == TypeRepas.COLLATION ? c.sum() : c.average().orElse(0);
        }).sum();
        return (int) Math.round(total);
    }

    /** L'objectif est un texte libre : au moindre doute, il est ignore. */
    static Objectif lireObjectif(PlanNutritionnel plan) {
        if (plan == null || plan.getObjectifNutritionnel() == null) return Objectif.INCONNU;
        String t = Normalizer.normalize(plan.getObjectifNutritionnel(), Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT);
        if (t.matches("(?s).*\\b(eviter|sans|prevenir|limiter|stopper|arreter|ne pas)\\b.*")) return Objectif.INCONNU;
        boolean perte = t.matches("(?s).*(perte de (poids|masse gras)|perdre|maigrir|mincir|amaigrissement).*");
        boolean prise = t.matches("(?s).*(prise de (poids|masse|muscle)|prendre du (poids|muscle)|grossir).*");
        boolean maintien = t.matches("(?s).*(maintien|maintenir|stabilis).*");
        if ((perte ? 1 : 0) + (prise ? 1 : 0) + (maintien ? 1 : 0) != 1) return Objectif.INCONNU;
        return perte ? Objectif.PERTE : prise ? Objectif.PRISE : Objectif.MAINTIEN;
    }

    private record Tendance(double poids, double parJour) { }

    /** Droite des moindres carres ; une pente qui se confond avec les variations normales du poids compte pour 0. */
    private static Tendance tendance(List<MesureNutrition> pesees, LocalDate aujourdhui) {
        int n = pesees.size();
        double[] x = pesees.stream().mapToDouble(m -> ChronoUnit.DAYS.between(aujourdhui, m.getDate())).toArray();
        double[] y = pesees.stream().mapToDouble(MesureNutrition::getPoids).toArray();
        double mx = 0, my = 0, sxx = 0, sxy = 0, reste = 0;
        for (int i = 0; i < n; i++) { mx += x[i] / n; my += y[i] / n; }
        for (int i = 0; i < n; i++) { sxx += (x[i] - mx) * (x[i] - mx); sxy += (x[i] - mx) * (y[i] - my); }
        double pente = sxy / sxx;
        for (int i = 0; i < n; i++) { double r = y[i] - my - pente * (x[i] - mx); reste += r * r; }
        double erreur = Math.sqrt(reste / (n - 2) / sxx);
        return Math.abs(pente) <= 2 * erreur ? new Tendance(my, 0) : new Tendance(my - pente * mx, pente);
    }

    private static double arrondi(double v) { return Math.round(v * 10) / 10.0; }

    private static String fr(double v) { return String.format(Locale.FRANCE, "%.1f", v); }
}
