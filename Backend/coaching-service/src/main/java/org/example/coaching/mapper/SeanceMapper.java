package org.example.coaching.mapper;

import org.example.coaching.dto.SeanceRequest;
import org.example.coaching.dto.SeanceResponse;
import org.example.coaching.entity.Seance;
import org.example.coaching.entity.StatutSeance;

/**
 * Conversion entre l'entite Seance et ses DTO.
 */
public final class SeanceMapper {

    private SeanceMapper() {
    }

    /** Cree une nouvelle seance (statut PLANIFIEE par defaut), sans programme : il est rattache par le service. */
    public static Seance toEntity(SeanceRequest request) {
        Seance seance = new Seance();
        seance.setStatut(StatutSeance.PLANIFIEE);
        updateEntity(seance, request);
        return seance;
    }

    /** Recopie les champs de la requete (sans toucher a l'id ni au programme). */
    public static void updateEntity(Seance seance, SeanceRequest request) {
        seance.setTitre(request.titre().trim());
        seance.setDescription(ProgrammeMapper.nettoyer(request.description()));
        seance.setDatePrevue(request.datePrevue());
        seance.setDuree(request.duree());
        seance.setIntensite(request.intensite());
        if (request.statut() != null) {
            seance.setStatut(request.statut());
            if (request.statut() != StatutSeance.REALISEE) {
                seance.setRpe(null);
            }
        }
    }

    public static SeanceResponse toResponse(Seance seance) {
        return new SeanceResponse(
                seance.getId(),
                seance.getProgramme().getId(),
                seance.getTitre(),
                seance.getDescription(),
                seance.getDatePrevue(),
                seance.getDuree(),
                seance.getIntensite(),
                seance.getStatut(),
                seance.getRpe()
        );
    }
}
