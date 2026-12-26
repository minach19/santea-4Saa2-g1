package tn.esprit.pharmacyservice.entity;

import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "produits")
@Data @NoArgsConstructor @AllArgsConstructor @Builder
public class ProduitPharmaceutique {
    @Id
    private String id;
    private String nom;
    private String description;
    private String categorie;
    private String laboratoire;
    private String formePharmaceutique;
    private String dosage;
    private String dci;
    private String rxcui;
    private double prixReference;
    private boolean ordonnanceObligatoire;
}
