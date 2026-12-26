package tn.esprit.pharmacyservice.dto;

import jakarta.validation.constraints.Min;
import lombok.Data;

@Data
public class QuantiteRequest {
    @Min(value = 0, message = "La quantité doit être positive")
    private int quantiteDisponible;
}