package tn.esprit.pharmacyservice.service;

import feign.FeignException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import tn.esprit.pharmacyservice.client.UserClient;
import tn.esprit.pharmacyservice.dto.StockRequest;
import tn.esprit.pharmacyservice.dto.UserDto;
import tn.esprit.pharmacyservice.entity.StatutDisponibilite;
import tn.esprit.pharmacyservice.entity.StockPharmacie;
import tn.esprit.pharmacyservice.exception.ConflictException;
import tn.esprit.pharmacyservice.exception.ForbiddenException;
import tn.esprit.pharmacyservice.exception.ResourceNotFoundException;
import tn.esprit.pharmacyservice.exception.ServiceUnavailableException;
import tn.esprit.pharmacyservice.repository.ProduitRepository;
import tn.esprit.pharmacyservice.repository.StockRepository;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class StockService {

    private final StockRepository stockRepository;
    private final ProduitRepository produitRepository;
    private final UserClient userClient;

    public StockPharmacie create(StockRequest req, String userId) {
        verifierPharmacien(userId);
        if (!produitRepository.existsById(req.getProduitId())) {
            throw new ResourceNotFoundException("Produit introuvable : " + req.getProduitId());
        }
        if (stockRepository.findByProduitIdAndPharmacyId(req.getProduitId(), req.getPharmacyId()).isPresent()) {
            throw new ConflictException("Un stock existe déjà pour ce produit dans cette pharmacie");
        }
        StockPharmacie s = StockPharmacie.builder()
                .produitId(req.getProduitId())
                .pharmacyId(req.getPharmacyId())
                .quantiteDisponible(req.getQuantiteDisponible())
                .prixVente(req.getPrixVente())
                .build();
        refresh(s);
        return stockRepository.save(s);
    }

    public StockPharmacie getById(String id) {
        return stockRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Stock introuvable : " + id));
    }

    public List<StockPharmacie> getByProduit(String produitId) {
        return stockRepository.findByProduitId(produitId);
    }

    public StockPharmacie updateQuantite(String id, int quantite, String userId) {
        verifierPharmacien(userId);
        StockPharmacie s = getById(id);
        s.setQuantiteDisponible(quantite);
        refresh(s);
        return stockRepository.save(s);
    }

    public StockPharmacie updatePrix(String id, double prix, String userId) {
        verifierPharmacien(userId);
        StockPharmacie s = getById(id);
        s.setPrixVente(prix);
        refresh(s);
        return stockRepository.save(s);
    }

    public void delete(String id, String userId) {
        verifierPharmacien(userId);
        getById(id);
        stockRepository.deleteById(id);
    }

    private void refresh(StockPharmacie s) {
        s.setDateMiseAJour(LocalDateTime.now());
        int q = s.getQuantiteDisponible();
        if (q == 0) s.setStatutDisponibilite(StatutDisponibilite.RUPTURE);
        else if (q <= 10) s.setStatutDisponibilite(StatutDisponibilite.STOCK_FAIBLE);
        else s.setStatutDisponibilite(StatutDisponibilite.DISPONIBLE);
    }

    private void verifierPharmacien(String userId) {
        try {
            UserDto u = userClient.getUser(userId);
            if (!"PHARMACIEN".equalsIgnoreCase(u.getRole())) {
                throw new ForbiddenException("L'utilisateur n'a pas le rôle PHARMACIEN");
            }
        } catch (FeignException.NotFound e) {
            throw new ResourceNotFoundException("Utilisateur introuvable : " + userId);
        } catch (FeignException e) {
            throw new ServiceUnavailableException("User Service indisponible");
        }
    }
}