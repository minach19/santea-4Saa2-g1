package org.example.coaching.dto;

import java.util.List;

/**
 * Un programme sportif avec toutes ses seances (GET /api/coaching/programmes/{id}/details).
 * Les seances sont triees par datePrevue croissante.
 */
public record ProgrammeDetailResponse(
        ProgrammeResponse programme,
        int nombreSeances,
        List<SeanceResponse> seances
) {
}
