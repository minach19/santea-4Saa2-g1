package tn.esprit.pharmacyservice.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.pharmacyservice.dto.RappelAlerteResponse;
import tn.esprit.pharmacyservice.service.OpenFdaService;
import tn.esprit.pharmacyservice.service.StockService;
import java.util.List;

@RestController
@RequestMapping("/api/alertes")
@RequiredArgsConstructor
public class AlerteRappelController {
    private final OpenFdaService service;
    private final StockService stockService;
    @GetMapping("/rappels")
    public List<RappelAlerteResponse> rappels(@RequestHeader("Authorization") String authorization) {
        stockService.verifierPharmacien(authorization);
        return service.rappelsEnStock();
    }
}
