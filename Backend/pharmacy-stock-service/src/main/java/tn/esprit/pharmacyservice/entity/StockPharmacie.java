package tn.esprit.pharmacyservice.entity;

import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;
import java.time.LocalDateTime;

@Document(collection = "stocks")
@CompoundIndex(name = "produit_pharmacy_idx",
        def = "{'produitId': 1, 'pharmacyId': 1}", unique = true)
@Data @NoArgsConstructor @AllArgsConstructor @Builder
public class StockPharmacie {
    @Id
    private String id;
    private String produitId;
    private String pharmacyId;
    private int quantiteDisponible;
    private double prixVente;
    private LocalDateTime dateMiseAJour;
    private StatutDisponibilite statutDisponibilite;
    /** Id (User Service) du pharmacien qui a cree le stock. */
    private String pharmacienId;
    /** true tant que le compte du pharmacien est suspendu ou supprime : stock retire de la vente. */
    private boolean suspendu;
}