package tn.esprit.pharmacyservice.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Data;
import java.util.List;

@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class RxNormRelatedResponse {
    private RelatedGroup relatedGroup;

    @Data @JsonIgnoreProperties(ignoreUnknown = true)
    public static class RelatedGroup { private List<ConceptGroup> conceptGroup; }

    @Data @JsonIgnoreProperties(ignoreUnknown = true)
    public static class ConceptGroup {
        private String tty;
        private List<ConceptProperties> conceptProperties;
    }

    @Data @JsonIgnoreProperties(ignoreUnknown = true)
    public static class ConceptProperties { private String rxcui; private String name; }
}
