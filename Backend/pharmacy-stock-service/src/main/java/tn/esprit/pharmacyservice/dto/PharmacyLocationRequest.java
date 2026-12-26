package tn.esprit.pharmacyservice.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class PharmacyLocationRequest {
    @NotBlank private String pharmacyId;
    @DecimalMin("-90.0") @DecimalMax("90.0") private double latitude;
    @DecimalMin("-180.0") @DecimalMax("180.0") private double longitude;
}
