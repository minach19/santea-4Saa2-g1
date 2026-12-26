package tn.esprit.sante.analyse.dto;

import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

/** Corps du PUT : userId et analyse ne sont pas modifiables. */
public record ResultatAnalyseUpdateRequest(
        @NotNull Double valeur,
        @NotNull LocalDate dateResultat,
        String commentaire) {}
