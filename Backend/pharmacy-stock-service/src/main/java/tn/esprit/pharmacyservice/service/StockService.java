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
import tn.esprit.pharmacyservice.messaging.StockEventPublisher;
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
    private final StockEventPublisher eventPublisher;

    public StockPharmacie create(StockRequest req, String userId) {
        UserDto pharmacien = verifierPharmacien(userId);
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
                .pharmacienId(pharmacien.getId())
                .build();
        refresh(s);
        StockPharmacie saved = stockRepository.save(s);
        eventPublisher.publishStockUpdated(saved);
        return saved;
    }

    public StockPharmacie getById(String id) {
        return stockRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Stock introuvable : " + id));
    }

    public List<StockPharmacie> getByProduit(String produitId) {
        // Les stocks d'un pharmacien suspendu (evenement user.status.changed) ne sont plus proposes
        return stockRepository.findByProduitId(produitId).stream()
                .filter(s -> !s.isSuspendu())
                .toList();
    }

    public StockPharmacie updateQuantite(String id, int quantite, String userId) {
        verifierPharmacien(userId);
        StockPharmacie s = getById(id);
        s.setQuantiteDisponible(quantite);
        refresh(s);
        StockPharmacie saved = stockRepository.save(s);
        eventPublisher.publishStockUpdated(saved);
        return saved;
    }

    public StockPharmacie updatePrix(String id, double prix, String userId) {
        verifierPharmacien(userId);
        StockPharmacie s = getById(id);
        s.setPrixVente(prix);
        refresh(s);
        StockPharmacie saved = stockRepository.save(s);
        eventPublisher.publishStockUpdated(saved);
        return saved;
    }

    public void delete(String id, String userId) {
        verifierPharmacien(userId);
        StockPharmacie stock = getById(id);
        stockRepository.deleteById(id);
        eventPublisher.publishStockDeleted(stock);
    }

    private void refresh(StockPharmacie s) {
        appliquerStatut(s);
    }

    /** Date de mise a jour et statut de disponibilite (0 : rupture, 10 ou moins : stock faible). */
    public static void appliquerStatut(StockPharmacie s) {
        s.setDateMiseAJour(LocalDateTime.now());
        int q = s.getQuantiteDisponible();
        if (q == 0) s.setStatutDisponibilite(StatutDisponibilite.RUPTURE);
        else if (q <= 10) s.setStatutDisponibilite(StatutDisponibilite.STOCK_FAIBLE);
        else s.setStatutDisponibilite(StatutDisponibilite.DISPONIBLE);
    }

    public UserDto verifierPharmacien(String userId) {
        return verifierRole(userId, "PHARMACIEN", "Compte pharmacien actif requis");
    }

    /** Pharmacy -> User : identite du patient (jeton Keycloak) avant une reservation. */
    public UserDto verifierPatient(String authorization) {
        return verifierRole(authorization, "PATIENT", "Compte patient actif requis");
    }

    private UserDto verifierRole(String userId, String role, String messageRefus) {
        try {
            UserDto u = userClient.getUser(userId);
            if (!role.equalsIgnoreCase(u.getRole()) || !"ACTIF".equalsIgnoreCase(u.getStatut())) {
                throw new ForbiddenException(messageRefus);
            }
            return u;
        } catch (FeignException.NotFound e) {
            throw new ResourceNotFoundException("Profil utilisateur introuvable");
        } catch (FeignException.Unauthorized | FeignException.Forbidden e) {
            throw new ForbiddenException("Authentification ou autorisation invalide");
        } catch (FeignException e) {
            throw new ServiceUnavailableException("User Service indisponible");
        }
    }
}
