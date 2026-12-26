package tn.esprit.pharmacyservice.dto;

import tn.esprit.pharmacyservice.entity.ProduitPharmaceutique;
import tn.esprit.pharmacyservice.entity.StockPharmacie;
import java.util.List;

public record ProduitOrdonnanceResponse(ProduitPharmaceutique produit, List<StockPharmacie> stocksDisponibles) { }
