package tn.esprit.sante.analyse.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import tn.esprit.sante.analyse.entities.Analyse;
import tn.esprit.sante.analyse.entities.ResultatAnalyse;

import java.time.LocalDate;

/** Reponse JSON d'un resultat ; "user" n'est present que pour GET /api/resultats-analyses/{id}. */
public record ResultatAnalyseResponse(
        Long id,
        Double valeur,
        LocalDate dateResultat,
        String commentaire,
        Long userId,
        Analyse analyse,
        @JsonInclude(JsonInclude.Include.NON_NULL) UserDto user) {

    public static ResultatAnalyseResponse de(ResultatAnalyse r) {
        return de(r, null);
    }

    public static ResultatAnalyseResponse de(ResultatAnalyse r, UserDto user) {
        return new ResultatAnalyseResponse(r.getId(), r.getValeur(), r.getDateResultat(),
                r.getCommentaire(), r.getUserId(), r.getAnalyse(), user);
    }
}
