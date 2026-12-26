package tn.esprit.pharmacyservice.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;
import java.util.List;

@Data @JsonIgnoreProperties(ignoreUnknown = true)
public class OcrSpaceResponse {
    @JsonProperty("IsErroredOnProcessing") private boolean erroredOnProcessing;
    @JsonProperty("ErrorMessage") private List<String> errorMessage;
    @JsonProperty("ParsedResults") private List<ParsedResult> parsedResults;
    @Data @JsonIgnoreProperties(ignoreUnknown = true)
    public static class ParsedResult { @JsonProperty("ParsedText") private String parsedText; }
}
