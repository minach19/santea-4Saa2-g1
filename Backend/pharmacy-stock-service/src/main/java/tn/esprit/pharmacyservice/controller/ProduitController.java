package tn.esprit.pharmacyservice.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import tn.esprit.pharmacyservice.dto.ProduitAvecStocksResponse;
import tn.esprit.pharmacyservice.dto.ProduitRequest;
import tn.esprit.pharmacyservice.entity.ProduitPharmaceutique;
import tn.esprit.pharmacyservice.service.ProduitService;
import java.util.List;

@RestController
@RequestMapping("/api/produits")
@RequiredArgsConstructor
public class ProduitController {

    private final ProduitService produitService;

    @PostMapping
    public ResponseEntity<ProduitPharmaceutique> create(@Valid @RequestBody ProduitRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(produitService.create(req));
    }

    @GetMapping
    public List<ProduitPharmaceutique> search(@RequestParam(required = false) String nom,
                                              @RequestParam(required = false) String categorie) {
        return produitService.search(nom, categorie);
    }

    @GetMapping("/{id}")
    public ProduitPharmaceutique getById(@PathVariable String id) {
        return produitService.getById(id);
    }

    @GetMapping("/{id}/stocks")
    public ProduitAvecStocksResponse getWithStocks(@PathVariable String id) {
        return produitService.getWithStocks(id);
    }
    @PutMapping("/{id}")
    public ProduitPharmaceutique update(@PathVariable String id,
                                        @Valid @RequestBody ProduitRequest req) {
        return produitService.update(id, req);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable String id) {
        produitService.delete(id);
        return ResponseEntity.noContent().build();
    }
}