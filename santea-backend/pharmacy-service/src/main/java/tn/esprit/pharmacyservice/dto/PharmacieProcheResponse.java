package tn.esprit.pharmacyservice.dto;

public record PharmacieProcheResponse(String pharmacyId, String stockId, int quantiteDisponible,
                                       double latitude, double longitude, double distanceMetres,
                                       Double dureeSecondes, String calcul) { }
