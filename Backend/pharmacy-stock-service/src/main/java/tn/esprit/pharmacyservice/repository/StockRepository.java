package tn.esprit.pharmacyservice.repository;

import org.springframework.data.mongodb.repository.MongoRepository;
import tn.esprit.pharmacyservice.entity.StockPharmacie;
import java.util.List;
import java.util.Optional;

public interface StockRepository extends MongoRepository<StockPharmacie, String> {
    List<StockPharmacie> findByProduitId(String produitId);
    Optional<StockPharmacie> findByProduitIdAndPharmacyId(String produitId, String pharmacyId);
    void deleteByProduitId(String produitId);
    List<StockPharmacie> findByPharmacienId(String pharmacienId);
}