package tn.esprit.pharmacyservice.dto;

import java.util.List;

public record OrsMatrixRequest(List<List<Double>> locations, List<String> sources,
                               List<String> destinations, List<String> metrics, String units) { }
