package tn.esprit.sante.analyse.dto;

import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

/** Corps du POST /api/resultats-analyses. */
public record ResultatAnalyseRequest(
        @NotNull Double valeur,
        @NotNull LocalDate dateResultat,
        String commentaire,
        @NotNull Long userId,
        @NotNull Long analyseId) {}
