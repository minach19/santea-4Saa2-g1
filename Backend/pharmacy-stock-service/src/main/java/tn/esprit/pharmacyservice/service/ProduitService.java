package tn.esprit.pharmacyservice.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import tn.esprit.pharmacyservice.dto.ProduitAvecStocksResponse;
import tn.esprit.pharmacyservice.dto.ProduitRequest;
import tn.esprit.pharmacyservice.entity.ProduitPharmaceutique;
import tn.esprit.pharmacyservice.entity.StockPharmacie;
import tn.esprit.pharmacyservice.exception.ResourceNotFoundException;
import tn.esprit.pharmacyservice.repository.ProduitRepository;
import tn.esprit.pharmacyservice.repository.StockRepository;

import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ProduitService {

    private final ProduitRepository produitRepository;
    private final StockRepository stockRepository;

    public ProduitPharmaceutique create(ProduitRequest req) {
        ProduitPharmaceutique p = new ProduitPharmaceutique();
        copy(req, p);
        return produitRepository.save(p);
    }

    public List<ProduitPharmaceutique> search(String nom, String categorie) {
        if (nom != null && !nom.isBlank()) return produitRepository.findByNomContainingIgnoreCase(nom);
        if (categorie != null && !categorie.isBlank()) return produitRepository.findByCategorieIgnoreCase(categorie);
        return produitRepository.findAll();
    }

    public ProduitPharmaceutique getById(String id) {
        return produitRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Produit introuvable : " + id));
    }

    public ProduitPharmaceutique update(String id, ProduitRequest req) {
        ProduitPharmaceutique p = getById(id);
        copy(req, p);
        return produitRepository.save(p);
    }

    public ProduitAvecStocksResponse getWithStocks(String id) {
        ProduitPharmaceutique p = getById(id);
        List<StockPharmacie> stocks = stockRepository.findByProduitId(id).stream()
                .sorted(Comparator.comparingDouble(StockPharmacie::getPrixVente))
                .toList();
        return new ProduitAvecStocksResponse(p, stocks);
    }

    public void delete(String id) {
        getById(id);
        stockRepository.deleteByProduitId(id);
        produitRepository.deleteById(id);
    }

    private void copy(ProduitRequest req, ProduitPharmaceutique p) {
        p.setNom(req.getNom());
        p.setDescription(req.getDescription());
        p.setCategorie(req.getCategorie());
        p.setLaboratoire(req.getLaboratoire());
        p.setFormePharmaceutique(req.getFormePharmaceutique());
        p.setDosage(req.getDosage());
        p.setPrixReference(req.getPrixReference());
        p.setOrdonnanceObligatoire(req.isOrdonnanceObligatoire());
    }
}