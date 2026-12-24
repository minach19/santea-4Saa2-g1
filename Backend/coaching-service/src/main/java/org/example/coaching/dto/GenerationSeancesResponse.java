package org.example.coaching.dto;

import org.example.coaching.entity.IntensiteSeance;

import java.util.List;

/**
 * Resultat de POST /api/coaching/programmes/{id}/generer-seances.
 *
 * @param joursDejaOccupes jours du planning qui avaient deja une seance (non modifiee)
 * @param source           d'ou viennent le rythme et l'intensite (adaptation au regime ou niveau du programme)
 */
public record GenerationSeancesResponse(
        Long programmeId,
        int seancesCreees,
        int joursDejaOccupes,
        int seancesParSemaine,
        IntensiteSeance intensite,
        String source,
        List<SeanceResponse> seances
) {
}
