package tn.esprit.pharmacyservice.repository;

import org.springframework.data.mongodb.repository.MongoRepository;
import tn.esprit.pharmacyservice.entity.ProduitPharmaceutique;
import java.util.List;

public interface ProduitRepository extends MongoRepository<ProduitPharmaceutique, String> {
    List<ProduitPharmaceutique> findByCategorieIgnoreCase(String categorie);
    List<ProduitPharmaceutique> findByNomContainingIgnoreCase(String nom);
}