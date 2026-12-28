package tn.esprit.pharmacyservice.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;
import java.util.List;

@Data @JsonIgnoreProperties(ignoreUnknown = true)
public class OcrSpaceResponse {
    @JsonProperty("IsErroredOnProcessing") private boolean erroredOnProcessing;
    /** OCR.space renvoie une liste en cas d'erreur, mais un texte vide quand la lecture a reussi. */
    @JsonFormat(with = JsonFormat.Feature.ACCEPT_SINGLE_VALUE_AS_ARRAY)
    @JsonProperty("ErrorMessage") private List<String> errorMessage;
    @JsonProperty("ParsedResults") private List<ParsedResult> parsedResults;
    @Data @JsonIgnoreProperties(ignoreUnknown = true)
    public static class ParsedResult { @JsonProperty("ParsedText") private String parsedText; }
}
