package tn.esprit.pharmacyservice.repository;

import org.springframework.data.mongodb.repository.MongoRepository;
import tn.esprit.pharmacyservice.entity.ProcessedEvent;

public interface ProcessedEventRepository extends MongoRepository<ProcessedEvent, String> {
}