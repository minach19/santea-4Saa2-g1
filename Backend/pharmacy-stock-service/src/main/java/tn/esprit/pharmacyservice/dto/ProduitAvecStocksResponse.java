package tn.esprit.pharmacyservice.dto;

import lombok.*;
import tn.esprit.pharmacyservice.entity.ProduitPharmaceutique;
import tn.esprit.pharmacyservice.entity.StockPharmacie;
import java.util.List;

@Data @NoArgsConstructor @AllArgsConstructor
public class ProduitAvecStocksResponse {
    private ProduitPharmaceutique produit;
    private List<StockPharmacie> stocks;
}