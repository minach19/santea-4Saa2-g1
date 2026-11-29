package org.example.coaching.mapper;

import org.example.coaching.dto.ProgrammeDetailResponse;
import org.example.coaching.dto.ProgrammeRequest;
import org.example.coaching.dto.ProgrammeResponse;
import org.example.coaching.dto.SeanceResponse;
import org.example.coaching.entity.ProgrammeSportif;
import org.example.coaching.entity.StatutProgramme;

import java.util.List;

/**
 * Conversion entre l'entite ProgrammeSportif et ses DTO.
 */
public final class ProgrammeMapper {

    private ProgrammeMapper() {
    }

    /** Cree une nouvelle entite a partir de la requete (statut EN_PREPARATION par defaut). */
    public static ProgrammeSportif toEntity(ProgrammeRequest request) {
        ProgrammeSportif programme = new ProgrammeSportif();
        programme.setStatut(StatutProgramme.EN_PREPARATION);
        updateEntity(programme, request);
        return programme;
    }

    /** Recopie les champs de la requete dans une entite existante (sans toucher a l'id ni aux seances). */
    public static void updateEntity(ProgrammeSportif programme, ProgrammeRequest request) {
        programme.setPatientId(request.patientId());
        programme.setCoachId(request.coachId());
        programme.setTitre(request.titre().trim());
        programme.setDescription(nettoyer(request.description()));
        programme.setObjectifSportif(request.objectifSportif().trim());
        programme.setNiveau(request.niveau());
        programme.setDateDebut(request.dateDebut());
        programme.setDateFin(request.dateFin());
        programme.setDureeSemaines(request.dureeSemaines());
        if (request.statut() != null) {
            programme.setStatut(request.statut());
        }
    }

    public static ProgrammeResponse toResponse(ProgrammeSportif programme) {
        return new ProgrammeResponse(
                programme.getId(),
                programme.getPatientId(),
                programme.getCoachId(),
                programme.getTitre(),
                programme.getDescription(),
                programme.getObjectifSportif(),
                programme.getNiveau(),
                programme.getDateDebut(),
                programme.getDateFin(),
                programme.getDureeSemaines(),
                programme.getStatut()
        );
    }

    /** Programme + ses seances (deja triees par datePrevue grace a @OrderBy). */
    public static ProgrammeDetailResponse toDetailResponse(ProgrammeSportif programme) {
        List<SeanceResponse> seances = programme.getSeances().stream()
                .map(SeanceMapper::toResponse)
                .toList();
        return new ProgrammeDetailResponse(toResponse(programme), seances.size(), seances);
    }

    /** Description vide ou faite d'espaces : stockee comme absente. */
    static String nettoyer(String texte) {
        return (texte == null || texte.isBlank()) ? null : texte.trim();
    }
}
