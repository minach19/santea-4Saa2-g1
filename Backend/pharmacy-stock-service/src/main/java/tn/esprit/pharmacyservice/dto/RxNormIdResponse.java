package tn.esprit.pharmacyservice.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.List;

/** Reponse de rxcui.json : code(s) RxNorm du nom exact. */
@JsonIgnoreProperties(ignoreUnknown = true)
public record RxNormIdResponse(IdGroup idGroup) {
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record IdGroup(List<String> rxnormId) { }
}
