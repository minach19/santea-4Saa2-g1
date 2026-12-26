package tn.esprit.pharmacyservice.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class StockRequest {
    @NotBlank(message = "Le produitId est obligatoire")
    private String produitId;
    @NotBlank(message = "Le pharmacyId est obligatoire")
    private String pharmacyId;
    @Min(value = 0, message = "La quantité doit être positive")
    private int quantiteDisponible;
    @Min(value = 0, message = "Le prix doit être positif")
    private double prixVente;
}