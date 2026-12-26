package tn.esprit.pharmacyservice.repository;

import org.springframework.data.mongodb.repository.MongoRepository;
import tn.esprit.pharmacyservice.entity.PharmacyLocation;

public interface PharmacyLocationRepository extends MongoRepository<PharmacyLocation, String> { }
