package tn.esprit.pharmacyservice.repository;

import org.springframework.data.mongodb.repository.MongoRepository;
import tn.esprit.pharmacyservice.entity.Reservation;

import java.util.List;

public interface ReservationRepository extends MongoRepository<Reservation, String> {
    List<Reservation> findByPatientIdOrderByDateDemandeDesc(String patientId);
    List<Reservation> findByPharmacyIdOrderByDateDemandeDesc(String pharmacyId);
}
