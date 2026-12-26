package tn.esprit.pharmacyservice.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import tn.esprit.pharmacyservice.dto.PrixRequest;
import tn.esprit.pharmacyservice.dto.QuantiteRequest;
import tn.esprit.pharmacyservice.dto.StockRequest;
import tn.esprit.pharmacyservice.entity.StockPharmacie;
import tn.esprit.pharmacyservice.service.StockService;
import java.util.List;

@RestController
@RequestMapping("/api/stocks")
@RequiredArgsConstructor
public class StockController {

    private final StockService stockService;

    @PostMapping
    public ResponseEntity<StockPharmacie> create(@RequestHeader("Authorization") String userId,
                                                 @Valid @RequestBody StockRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(stockService.create(req, userId));
    }

    @GetMapping("/{id}")
    public StockPharmacie getById(@PathVariable String id) {
        return stockService.getById(id);
    }

    @GetMapping("/produit/{produitId}")
    public List<StockPharmacie> getByProduit(@PathVariable String produitId) {
        return stockService.getByProduit(produitId);
    }

    @PatchMapping("/{id}/quantite")
    public StockPharmacie updateQuantite(@RequestHeader("Authorization") String userId,
                                         @PathVariable String id,
                                         @Valid @RequestBody QuantiteRequest req) {
        return stockService.updateQuantite(id, req.getQuantiteDisponible(), userId);
    }

    @PatchMapping("/{id}/prix")
    public StockPharmacie updatePrix(@RequestHeader("Authorization") String userId,
                                     @PathVariable String id,
                                     @Valid @RequestBody PrixRequest req) {
        return stockService.updatePrix(id, req.getPrixVente(), userId);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@RequestHeader("Authorization") String userId,
                                       @PathVariable String id) {
        stockService.delete(id, userId);
        return ResponseEntity.noContent().build();
    }
}
