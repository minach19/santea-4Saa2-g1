package tn.esprit.pharmacyservice.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Data;
import java.util.List;

@Data @JsonIgnoreProperties(ignoreUnknown = true)
public class OpenFdaResponse {
    private List<Record> results;
    @Data @JsonIgnoreProperties(ignoreUnknown = true)
    public static class Record {
        private String recall_number;
        private String reason_for_recall;
        private String status;
        private String classification;
        private String product_description;
        private String report_date;
        private String recalling_firm;
    }
}
