package tn.esprit.pharmacyservice.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import tn.esprit.pharmacyservice.dto.ScanOrdonnanceResponse;
import tn.esprit.pharmacyservice.service.OcrOrdonnanceService;
import tn.esprit.pharmacyservice.service.StockService;

@RestController
@RequestMapping("/api/ordonnances")
@RequiredArgsConstructor
public class OrdonnanceController {
    private final OcrOrdonnanceService ocrService;
    private final StockService stockService;

    @PostMapping(value = "/scan", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ScanOrdonnanceResponse scan(@RequestHeader("Authorization") String authorization,
                                       @RequestPart("file") MultipartFile file) {
        stockService.verifierPharmacien(authorization);
        return ocrService.scanner(file);
    }
}
