package tn.esprit.pharmacyservice.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Data;
import java.util.List;

@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class RxNormDrugsResponse {
    private DrugGroup drugGroup;

    @Data @JsonIgnoreProperties(ignoreUnknown = true)
    public static class DrugGroup { private List<ConceptGroup> conceptGroup; }

    @Data @JsonIgnoreProperties(ignoreUnknown = true)
    public static class ConceptGroup {
        private String tty;
        private List<ConceptProperties> conceptProperties;
    }

    @Data @JsonIgnoreProperties(ignoreUnknown = true)
    public static class ConceptProperties {
        private String rxcui;
        private String name;
        private String synonym;
        private String tty;
    }
}
