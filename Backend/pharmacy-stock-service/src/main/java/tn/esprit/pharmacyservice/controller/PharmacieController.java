package tn.esprit.pharmacyservice.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import tn.esprit.pharmacyservice.dto.PharmacieProcheResponse;
import tn.esprit.pharmacyservice.dto.PharmacyLocationRequest;
import tn.esprit.pharmacyservice.entity.PharmacyLocation;
import tn.esprit.pharmacyservice.service.PharmacieProcheService;
import tn.esprit.pharmacyservice.service.StockService;
import java.util.List;

@RestController
@RequestMapping("/api/pharmacies")
@RequiredArgsConstructor
public class PharmacieController {
    private final PharmacieProcheService service;
    private final StockService stockService;

    @PutMapping("/coordonnees")
    public PharmacyLocation enregistrer(@RequestHeader("Authorization") String authorization,
                                        @Valid @RequestBody PharmacyLocationRequest request) {
        stockService.verifierPharmacien(authorization);
        return service.enregistrer(request);
    }

    @GetMapping("/proches")
    public List<PharmacieProcheResponse> proches(@RequestHeader("Authorization") String authorization,
                                                 @RequestParam String produitId,
                                                 @RequestParam double latitude,
                                                 @RequestParam double longitude) {
        stockService.verifierPatient(authorization);
        if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180)
            throw new IllegalArgumentException("Coordonnées invalides");
        return service.proches(produitId, latitude, longitude);
    }
}
