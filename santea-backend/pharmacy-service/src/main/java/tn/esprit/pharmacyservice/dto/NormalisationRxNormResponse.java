package tn.esprit.pharmacyservice.dto;

import java.util.List;

public record NormalisationRxNormResponse(boolean trouve, String rxcui, String dci,
                                           List<String> substancesActives,
                                           boolean saisieManuelleRequise) { }
