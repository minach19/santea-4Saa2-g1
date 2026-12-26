package tn.esprit.pharmacyservice.dto;

public record RappelAlerteResponse(String produitId, String nomProduit, String substanceActive,
                                    String recallNumber, String status, String classification,
                                    String descriptionProduit, String motif, String dateRapport,
                                    String entreprise, String avertissement) { }
