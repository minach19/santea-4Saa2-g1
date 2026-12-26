package tn.esprit.pharmacyservice.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Data;
import java.util.List;

@Data @JsonIgnoreProperties(ignoreUnknown = true)
public class OrsMatrixResponse {
    private List<List<Double>> distances;
    private List<List<Double>> durations;
}
