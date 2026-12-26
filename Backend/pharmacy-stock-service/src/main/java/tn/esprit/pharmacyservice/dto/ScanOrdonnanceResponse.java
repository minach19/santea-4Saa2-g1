package tn.esprit.pharmacyservice.dto;

import java.util.List;

public record ScanOrdonnanceResponse(String texteExtrait, List<ProduitOrdonnanceResponse> correspondances,
                                     String confirmationRequise) { }
