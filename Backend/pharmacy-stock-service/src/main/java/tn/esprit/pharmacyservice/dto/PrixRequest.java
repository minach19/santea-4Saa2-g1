package tn.esprit.pharmacyservice.dto;

import jakarta.validation.constraints.Min;
import lombok.Data;

@Data
public class PrixRequest {
    @Min(value = 0, message = "Le prix doit être positif")
    private double prixVente;
}