package com.santea.servicesantequotidienne.vigilance;

import com.santea.servicesantequotidienne.entity.JourneeSante;
import com.santea.servicesantequotidienne.entity.SymptomeQuotidien;
import com.santea.servicesantequotidienne.vigilance.Vigilance.Signal;

import java.text.Normalizer;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import java.util.function.Function;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Compare les derniers jours du patient a ses propres habitudes, et non a une norme generale.
 * Un ecart compte s'il depasse a la fois un minimum utile et les variations normales du patient (1,5 ecart-type).
 */
public final class DetectionPrecoce {

    /** Periode recente : aujourd'hui et les 3 jours d'avant. */
    public static final int JOURS_RECENTS = 4;
    /** Periode de comparaison : les 30 jours qui precedent. */
    public static final int JOURS_HABITUELS = 30;
    static final int RECENTS_REQUIS = 3;
    static final int HABITUELS_REQUIS = 7;
    private static final int SEUIL_SURVEILLER = 30;
    private static final int SEUIL_ALERTE = 60;

    private static final Pattern HEURES = Pattern.compile("(\\d{1,2}(?:[.,]\\d+)?)\\s*(?:h|heures?)\\s*(\\d{1,2})?");
    private static final Pattern MINUTES = Pattern.compile("(\\d{1,3})\\s*(?:min|mn)");
    private static final Pattern NOMBRE = Pattern.compile("\\d{1,2}(?:[.,]\\d+)?");

    private enum Sens { BAISSE, HAUSSE, LES_DEUX }

    private DetectionPrecoce() { }

    public static LocalDate debut(LocalDate aujourdhui) { return aujourdhui.minusDays(JOURS_RECENTS + JOURS_HABITUELS - 1L); }

    public static Vigilance analyser(Collection<JourneeSante> journees, Collection<SymptomeQuotidien> symptomes, LocalDate aujourdhui) {
        LocalDate debutRecent = aujourdhui.minusDays(JOURS_RECENTS - 1L);
        LocalDate debut = debut(aujourdhui);
        // Une seule journee par date : la derniere enregistree.
        Map<LocalDate, JourneeSante> parDate = new TreeMap<>();
        journees.stream()
                .filter(j -> !j.getDate().isBefore(debut) && !j.getDate().isAfter(aujourdhui))
                .sorted(Comparator.comparing(JourneeSante::getId, Comparator.nullsFirst(Comparator.naturalOrder())))
                .forEach(j -> parDate.put(j.getDate(), j));
        List<JourneeSante> recents = parDate.values().stream().filter(j -> !j.getDate().isBefore(debutRecent)).toList();
        List<JourneeSante> habituels = parDate.values().stream().filter(j -> j.getDate().isBefore(debutRecent)).toList();
        List<SymptomeQuotidien> derniers = symptomes.stream()
                .filter(s -> !jour(s).isBefore(debutRecent) && !jour(s).isAfter(aujourdhui)).toList();
        boolean urgence = derniers.stream().anyMatch(DetectionPrecoce::urgent);

        List<Signal> signaux = new ArrayList<>();
        Integer score = null;
        NiveauVigilance niveau = NiveauVigilance.STABLE;
        if (recents.size() >= RECENTS_REQUIS && habituels.size() >= HABITUELS_REQUIS) {
            Comparaison c = new Comparaison(recents, habituels, signaux);
            c.mesure("SOMMEIL", "Sommeil", j -> heures(j.getSommeil()), " h", Sens.BAISSE, 20, 1, 0);
            c.mesure("TENSION", "Tension systolique", j -> nombre(j.getTensionSystolique()), " mmHg", Sens.LES_DEUX, 20, 10, 0);
            c.mesure("POIDS", "Poids", j -> nombre(j.getPoids()), " kg", Sens.LES_DEUX, 15, 0, 0.02);
            c.mesure("STRESS", "Stress", j -> echelle(j.getStress(), "faible", "modere", "eleve"), null, Sens.HAUSSE, 15, 0.7, 0);
            c.mesure("HUMEUR", "Humeur", j -> echelle(j.getHumeur(), "mauvaise", "moyenne", "bonne"), null, Sens.BAISSE, 15, 0.7, 0);
            c.mesure("EAU", "Eau bue", j -> nombre(j.getEauBue()), "", Sens.BAISSE, 10, 0, 0.25);
            c.mesure("ACTIVITE", "Activité physique", j -> minutes(j.getActivitePhysique()), " min", Sens.BAISSE, 10, 10, 0.5);
            symptomes(symptomes, derniers, debut, debutRecent, habituels.size(), recents.size(), signaux);
            signaux.sort(Comparator.comparingInt(Signal::points).reversed());
            score = Math.min(100, signaux.stream().mapToInt(Signal::points).sum());
            niveau = score >= SEUIL_ALERTE ? NiveauVigilance.ALERTE
                    : score >= SEUIL_SURVEILLER ? NiveauVigilance.A_SURVEILLER : NiveauVigilance.STABLE;
        }
        if (urgence) niveau = NiveauVigilance.ALERTE;
        return new Vigilance(niveau, score, aujourdhui, List.copyOf(signaux), conseil(niveau, urgence, signaux), urgence,
                recents.size(), RECENTS_REQUIS, habituels.size(), HABITUELS_REQUIS);
    }

    private record Comparaison(List<JourneeSante> recents, List<JourneeSante> habituels, List<Signal> signaux) {

        /** L'ecart donne la moitie des points au seuil, et tous les points au double du seuil. */
        void mesure(String code, String titre, Function<JourneeSante, Double> lire, String unite, Sens sens,
                    int poids, double minimum, double minimumRelatif) {
            List<Double> r = recents.stream().map(lire).filter(Objects::nonNull).toList();
            List<Double> h = habituels.stream().map(lire).filter(Objects::nonNull).toList();
            if (r.size() < RECENTS_REQUIS || h.size() < HABITUELS_REQUIS) return;
            double avant = moyenne(h), maintenant = moyenne(r);
            double ecartType = Math.sqrt(h.stream().mapToDouble(v -> (v - avant) * (v - avant)).sum() / h.size());
            double seuil = Math.max(Math.max(minimum, minimumRelatif * Math.abs(avant)), 1.5 * ecartType);
            double ecart = maintenant - avant;
            if (sens == Sens.BAISSE && ecart > 0 || sens == Sens.HAUSSE && ecart < 0) return;
            if (seuil <= 0 || Math.abs(ecart) < seuil) return;
            int points = (int) Math.round(poids * Math.min(1, Math.abs(ecart) / (2 * seuil)));
            String sensTexte = ecart < 0 ? "en baisse" : "en hausse";
            String detail = unite == null
                    ? ("STRESS".equals(code) ? "Plus élevé que d'habitude ces derniers jours." : "Moins bonne que d'habitude ces derniers jours.")
                    : fr(maintenant, unite) + " en moyenne ces derniers jours, contre " + fr(avant, unite) + " d'habitude.";
            signaux.add(new Signal(code, titre + " " + sensTexte, detail, points));
        }
    }

    /** Le symptome le plus repete, s'il est plus frequent que d'habitude, puis une intensite forte recente. */
    private static void symptomes(Collection<SymptomeQuotidien> tous, List<SymptomeQuotidien> derniers, LocalDate debut,
                                  LocalDate debutRecent, int joursHabituels, int joursRecents, List<Signal> signaux) {
        Map<String, Set<LocalDate>> avant = joursParSymptome(tous.stream()
                .filter(s -> !jour(s).isBefore(debut) && jour(s).isBefore(debutRecent)).toList());
        joursParSymptome(derniers).entrySet().stream()
                .filter(e -> e.getValue().size() >= RECENTS_REQUIS)
                .filter(e -> (double) e.getValue().size() / joursRecents
                        >= 1.5 * avant.getOrDefault(e.getKey(), Set.of()).size() / joursHabituels)
                .max(Comparator.comparingInt(e -> e.getValue().size()))
                .ifPresent(e -> signaux.add(new Signal("SYMPTOME_REPETE", e.getKey() + " qui se répète",
                        "Noté " + e.getValue().size() + " jours sur les " + JOURS_RECENTS + " derniers, plus souvent que d'habitude.", 25)));
        derniers.stream().filter(s -> forte(s.getIntensite())).map(s -> s.getSymptome().getNomSymptome()).findFirst()
                .ifPresent(nom -> signaux.add(new Signal("SYMPTOME_FORT", "Symptôme fort : " + nom,
                        "Vous avez noté une intensité forte ces derniers jours.", 15)));
    }

    private static Map<String, Set<LocalDate>> joursParSymptome(List<SymptomeQuotidien> liste) {
        Map<String, Set<LocalDate>> m = new TreeMap<>();
        liste.forEach(s -> m.computeIfAbsent(s.getSymptome().getNomSymptome(), k -> new HashSet<>()).add(jour(s)));
        return m;
    }

    /** La date de la journee fait foi : celle du symptome est envoyee a part par le site. */
    private static LocalDate jour(SymptomeQuotidien s) { return s.getJourneeSante().getDate(); }

    private static boolean urgent(SymptomeQuotidien s) {
        String nom = simple(s.getSymptome().getNomSymptome());
        return nom.equals("douleur a la poitrine") && !simple(s.getIntensite()).startsWith("leger")
                || nom.equals("essoufflement") && forte(s.getIntensite());
    }

    private static boolean forte(String intensite) { return simple(intensite).startsWith("fort"); }

    private static String conseil(NiveauVigilance niveau, boolean urgence, List<Signal> signaux) {
        if (urgence) return "Vous avez noté un symptôme qui peut être grave. S'il est présent ou s'aggrave, n'attendez pas : appelez le 190.";
        if (niveau == NiveauVigilance.STABLE) return null;
        boolean tension = signaux.stream().anyMatch(s -> s.code().equals("TENSION") || s.titre().contains("Palpitations"));
        String qui = tension ? "un médecin généraliste ou un cardiologue" : "un médecin généraliste";
        return niveau == NiveauVigilance.ALERTE ? "Plusieurs changements arrivent en même temps. Prenez rendez-vous avec " + qui + "."
                : "Continuez à noter vos journées. Si cela dure, parlez-en à " + qui + ".";
    }

    // ---------- lecture des reponses libres : une valeur non comprise est ignoree, jamais devinee ----------

    static Double heures(String texte) {
        String t = simple(texte);
        Matcher m = HEURES.matcher(t);
        double v;
        if (m.find()) v = decimal(m.group(1)) + (m.group(2) == null ? 0 : Integer.parseInt(m.group(2)) / 60.0);
        else if (NOMBRE.matcher(t).matches()) v = decimal(t);
        else return null;
        return v <= 24 ? v : null;
    }

    static Double minutes(String texte) {
        String t = simple(texte);
        if (t.equals("repos") || t.equals("aucune")) return 0.0;
        Matcher h = HEURES.matcher(t);
        if (h.find()) return decimal(h.group(1)) * 60 + (h.group(2) == null ? 0 : Integer.parseInt(h.group(2)));
        Matcher m = MINUTES.matcher(t);
        return m.find() ? Double.valueOf(m.group(1)) : null;
    }

    private static Double echelle(String texte, String... niveaux) {
        String t = simple(texte);
        for (int i = 0; i < niveaux.length; i++) if (t.equals(niveaux[i])) return i + 1.0;
        return null;
    }

    private static Double nombre(Number n) { return n == null || n.doubleValue() < 0 ? null : n.doubleValue(); }

    private static double decimal(String s) { return Double.parseDouble(s.replace(',', '.')); }

    private static double moyenne(List<Double> v) { return v.stream().mapToDouble(Double::doubleValue).average().orElse(0); }

    private static String fr(double v, String unite) {
        if (unite.equals(" h")) {
            long minutes = Math.round(v * 60);
            return minutes / 60 + " h" + (minutes % 60 == 0 ? "" : String.format(" %02d", minutes % 60));
        }
        if (unite.equals(" min") || unite.equals(" mmHg")) return Math.round(v) + unite;
        return String.format(Locale.FRANCE, "%.1f", v).replace(",0", "") + unite;
    }

    private static String simple(String s) {
        return s == null ? "" : Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT).trim();
    }
}
