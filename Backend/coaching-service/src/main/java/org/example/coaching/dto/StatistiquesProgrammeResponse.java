package org.example.coaching.dto;

/**
 * Progression d'un programme (GET /api/coaching/programmes/{id}/statistiques).
 *
 * @param manquees          seances encore PLANIFIEE dont la date est passee
 * @param tauxRealisation   realisees / (realisees + manquees), en % ; null si aucune seance echue
 * @param avancementTemps   part de la periode du programme deja ecoulee, en %
 * @param avancementReel    realisees / seances non annulees, en %
 * @param etat              NON_COMMENCE, SANS_SEANCE, EN_AVANCE, DANS_LES_TEMPS ou EN_RETARD
 * @param rpeMoyen          effort ressenti moyen des seances realisees notees ; null si aucune
 */
public record StatistiquesProgrammeResponse(
        Long programmeId,
        int totalSeances,
        int realisees,
        int manquees,
        int annulees,
        int aVenir,
        Integer tauxRealisation,
        int minutesRealisees,
        int minutesPrevues,
        int avancementTemps,
        int avancementReel,
        EtatProgression etat,
        String message,
        Double rpeMoyen
) {

    public enum EtatProgression {
        NON_COMMENCE, SANS_SEANCE, EN_AVANCE, DANS_LES_TEMPS, EN_RETARD
    }
}
