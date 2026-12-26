package tn.esprit.pharmacyservice.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import tn.esprit.pharmacyservice.dto.ProduitAvecStocksResponse;
import tn.esprit.pharmacyservice.dto.ProduitRequest;
import tn.esprit.pharmacyservice.dto.NormalisationRxNormResponse;
import tn.esprit.pharmacyservice.entity.ProduitPharmaceutique;
import tn.esprit.pharmacyservice.service.ProduitService;
import tn.esprit.pharmacyservice.service.StockService;
import tn.esprit.pharmacyservice.service.RxNormService;
import java.util.List;

@RestController
@RequestMapping("/api/produits")
@RequiredArgsConstructor
public class ProduitController {

    private final ProduitService produitService;
    private final StockService stockService;
    private final RxNormService rxNormService;

    @PostMapping
    public ResponseEntity<ProduitPharmaceutique> create(@RequestHeader("Authorization") String auth, @Valid @RequestBody ProduitRequest req) {
        stockService.verifierPharmacien(auth);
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

    @PostMapping("/{id}/normalisation-rxnorm")
    public NormalisationRxNormResponse normaliserRxNorm(@RequestHeader("Authorization") String auth,
                                                        @PathVariable String id) {
        stockService.verifierPharmacien(auth);
        ProduitPharmaceutique produit = produitService.getById(id);
        NormalisationRxNormResponse resultat = rxNormService.normaliser(produit.getNom());
        if (resultat.trouve()) {
            produit.setDci(resultat.dci());
            produit.setRxcui(resultat.rxcui());
            produitService.save(produit);
        }
        return resultat;
    }

    @PutMapping("/{id}")
    public ProduitPharmaceutique update(@RequestHeader("Authorization") String auth, @PathVariable String id,
                                        @Valid @RequestBody ProduitRequest req) {
        stockService.verifierPharmacien(auth);
        return produitService.update(id, req);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@RequestHeader("Authorization") String auth, @PathVariable String id) {
        stockService.verifierPharmacien(auth);
        produitService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
