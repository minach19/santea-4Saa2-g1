package tn.esprit.pharmacyservice.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class ProduitRequest {
    @NotBlank(message = "Le nom est obligatoire")
    private String nom;
    private String description;
    @NotBlank(message = "La catégorie est obligatoire")
    private String categorie;
    private String laboratoire;
    private String formePharmaceutique;
    private String dosage;
    private String dci;
    private String rxcui;
    @Min(value = 0, message = "Le prix doit être positif")
    private double prixReference;
    private boolean ordonnanceObligatoire;
}
