package org.example.coaching.dto;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.example.coaching.entity.NiveauProgramme;
import org.example.coaching.entity.StatutProgramme;

import java.time.LocalDate;

/**
 * Donnees recues pour creer (POST) ou modifier (PUT) un programme sportif.
 * L'id n'est jamais fourni par le client : il est genere par la base.
 *
 * @param dateDebut format ISO (ex. 2026-12-01)
 * @param dateFin   facultative ; si renseignee, egale ou posterieure a dateDebut
 * @param statut    facultatif : EN_PREPARATION par defaut a la creation,
 *                  conserve tel quel lors d'une modification s'il est absent.
 */
public record ProgrammeRequest(

        @NotNull(message = "patientId est obligatoire")
        Long patientId,

        @NotNull(message = "coachId est obligatoire")
        Long coachId,

        @NotBlank(message = "titre ne doit pas etre vide")
        @Size(max = 150, message = "titre ne doit pas depasser 150 caracteres")
        String titre,

        @Size(max = 1000, message = "description ne doit pas depasser 1000 caracteres")
        String description,

        @NotBlank(message = "objectifSportif ne doit pas etre vide")
        @Size(max = 255, message = "objectifSportif ne doit pas depasser 255 caracteres")
        String objectifSportif,

        @NotNull(message = "niveau est obligatoire (DEBUTANT, INTERMEDIAIRE ou AVANCE)")
        NiveauProgramme niveau,

        @NotNull(message = "dateDebut est obligatoire")
        LocalDate dateDebut,

        LocalDate dateFin,

        @NotNull(message = "dureeSemaines est obligatoire")
        @Positive(message = "dureeSemaines doit etre strictement positive")
        Integer dureeSemaines,

        StatutProgramme statut
) {

    /** Coherence des dates : dateFin absente, ou egale/posterieure a dateDebut. */
    @JsonIgnore
    @AssertTrue(message = "dateFin doit etre egale ou posterieure a dateDebut")
    public boolean isPeriodeValide() {
        return dateDebut == null || dateFin == null || !dateFin.isBefore(dateDebut);
    }
}
