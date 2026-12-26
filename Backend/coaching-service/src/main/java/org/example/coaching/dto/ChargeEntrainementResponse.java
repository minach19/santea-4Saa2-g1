package org.example.coaching.dto;

import java.time.LocalDate;
import java.util.List;

/**
 * Charge d'entrainement semaine par semaine (GET /api/coaching/programmes/{id}/charge).
 * Charge d'une seance = duree (minutes) x coefficient d'intensite (FAIBLE 1, MODEREE 2, ELEVEE 3).
 *
 * @param alerte         alerte principale a partir de la semaine en cours (null si aucune)
 * @param semaineAlerte  numero de la semaine concernee par cette alerte
 */
public record ChargeEntrainementResponse(
        Long programmeId,
        List<SemaineCharge> semaines,
        AlerteCharge alerte,
        Integer semaineAlerte,
        String message
) {

    public enum AlerteCharge {
        NORMALE, SURENTRAINEMENT, BAISSE_ACTIVITE
    }

    /**
     * @param chargePrevue    seances non annulees de la semaine (planifiees et realisees)
     * @param chargeRealisee  seances realisees seulement
     * @param variation       evolution de la charge prevue par rapport a la semaine precedente, en % (null si pas de base)
     * @param alerte          null pour la premiere semaine ou si la semaine precedente est vide
     */
    public record SemaineCharge(
            int numero,
            LocalDate debut,
            LocalDate fin,
            int chargePrevue,
            int chargeRealisee,
            Integer variation,
            AlerteCharge alerte,
            boolean enCours
    ) {
    }
}
