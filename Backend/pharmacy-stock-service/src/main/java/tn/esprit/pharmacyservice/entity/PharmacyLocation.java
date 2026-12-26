package tn.esprit.pharmacyservice.entity;

import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "pharmacy_locations")
@Data @NoArgsConstructor @AllArgsConstructor @Builder
public class PharmacyLocation {
    @Id private String pharmacyId;
    private double latitude;
    private double longitude;
}
