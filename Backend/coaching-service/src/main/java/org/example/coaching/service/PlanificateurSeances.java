package org.example.coaching.service;

import org.example.coaching.entity.AdaptationRegime;
import org.example.coaching.entity.CategorieRegime;
import org.example.coaching.entity.IntensiteSeance;
import org.example.coaching.entity.NiveauProgramme;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static java.time.DayOfWeek.FRIDAY;
import static java.time.DayOfWeek.MONDAY;
import static java.time.DayOfWeek.SATURDAY;
import static java.time.DayOfWeek.THURSDAY;
import static java.time.DayOfWeek.TUESDAY;
import static java.time.DayOfWeek.WEDNESDAY;

/**
 * Generation automatique du planning des seances (fonction pure, sans Spring ni base).
 * <ul>
 *   <li>rythme et intensite : ceux de l'adaptation au regime si elle existe, sinon selon le niveau ;</li>
 *   <li>jours repartis dans la semaine, au plus 6 seances : le dimanche reste un jour de repos ;</li>
 *   <li>duree selon l'intensite : FAIBLE 30 min, MODEREE 45 min, ELEVEE 60 min ;</li>
 *   <li>jamais deux seances ELEVEE deux jours de suite (la seconde passe en MODEREE) ;</li>
 *   <li>un jour qui a deja une seance n'est pas touche.</li>
 * </ul>
 */
public final class PlanificateurSeances {

    public static final LocalTime HEURE_SEANCE = LocalTime.of(18, 0);
    public static final int MAX_PAR_SEMAINE = 6;

    private static final Map<Integer, Set<DayOfWeek>> JOURS = Map.of(
            1, EnumSet.of(WEDNESDAY),
            2, EnumSet.of(TUESDAY, FRIDAY),
            3, EnumSet.of(MONDAY, WEDNESDAY, FRIDAY),
            4, EnumSet.of(MONDAY, TUESDAY, THURSDAY, FRIDAY),
            5, EnumSet.of(MONDAY, TUESDAY, WEDNESDAY, FRIDAY, SATURDAY),
            6, EnumSet.of(MONDAY, TUESDAY, WEDNESDAY, THURSDAY, FRIDAY, SATURDAY));

    private PlanificateurSeances() {
    }

    /** Rythme, intensite et titre des seances a generer, avec leur origine. */
    public record Parametres(int seancesParSemaine, IntensiteSeance intensite, String titre, String source) {
    }

    public record SeancePrevue(LocalDateTime datePrevue, int duree, IntensiteSeance intensite,
                               String titre, String description) {
    }

    public record Planning(List<SeancePrevue> seances, int joursDejaOccupes) {
    }

    public static int dureeSelonIntensite(IntensiteSeance intensite) {
        return switch (intensite) {
            case FAIBLE -> 30;
            case MODEREE -> 45;
            case ELEVEE -> 60;
        };
    }

    /** Parametres tires de l'adaptation au regime (plan nutritionnel du patient). */
    public static Parametres depuisAdaptation(AdaptationRegime adaptation) {
        return new Parametres(adaptation.getSeancesParSemaine(), adaptation.getIntensiteConseillee(),
                titre(adaptation.getCategorie()),
                "adaptation au régime (plan nutritionnel n° " + adaptation.getPlanNutritionnelId() + ")");
    }

    /** Sans plan nutritionnel : rythme selon le niveau du programme. */
    public static Parametres selonNiveau(NiveauProgramme niveau, String objectifSportif) {
        String titre = tronquer("Entraînement : " + objectifSportif, 150);
        return switch (niveau) {
            case DEBUTANT -> new Parametres(3, IntensiteSeance.FAIBLE, titre, "niveau du programme (débutant)");
            case INTERMEDIAIRE -> new Parametres(4, IntensiteSeance.MODEREE, titre, "niveau du programme (intermédiaire)");
            case AVANCE -> new Parametres(5, IntensiteSeance.ELEVEE, titre, "niveau du programme (avancé)");
        };
    }

    static String titre(CategorieRegime categorie) {
        return switch (categorie) {
            case PERTE_DE_POIDS -> "Cardio et endurance";
            case PRISE_DE_MASSE -> "Renforcement musculaire";
            case SANTE_METABOLIQUE -> "Activité douce";
            case EQUILIBRE -> "Séance mixte";
        };
    }

    /**
     * Planning du jour debut au jour fin inclus.
     *
     * @param joursOccupes jours qui ont deja une seance (non annulee)
     */
    public static Planning planifier(LocalDate debut, LocalDate fin, Parametres parametres, Set<LocalDate> joursOccupes) {
        int rythme = Math.max(1, Math.min(MAX_PAR_SEMAINE, parametres.seancesParSemaine()));
        Set<DayOfWeek> jours = JOURS.get(rythme);
        List<SeancePrevue> seances = new ArrayList<>();
        int occupes = 0;
        boolean veilleElevee = false;
        for (LocalDate jour = debut; !jour.isAfter(fin); jour = jour.plusDays(1)) {
            if (!jours.contains(jour.getDayOfWeek())) {
                veilleElevee = false;
                continue;
            }
            if (joursOccupes.contains(jour)) {
                occupes++;
                veilleElevee = false;
                continue;
            }
            IntensiteSeance intensite = parametres.intensite();
            if (intensite == IntensiteSeance.ELEVEE && veilleElevee) {
                intensite = IntensiteSeance.MODEREE;
            }
            String description = "Séance générée automatiquement : " + rythme + " par semaine, intensité "
                    + libelle(intensite) + " — d'après " + parametres.source() + ".";
            seances.add(new SeancePrevue(jour.atTime(HEURE_SEANCE), dureeSelonIntensite(intensite), intensite,
                    parametres.titre(), description));
            veilleElevee = intensite == IntensiteSeance.ELEVEE;
        }
        return new Planning(seances, occupes);
    }

    static String libelle(IntensiteSeance intensite) {
        return switch (intensite) {
            case FAIBLE -> "faible";
            case MODEREE -> "modérée";
            case ELEVEE -> "élevée";
        };
    }

    private static String tronquer(String texte, int max) {
        return texte.length() <= max ? texte : texte.substring(0, max);
    }
}
