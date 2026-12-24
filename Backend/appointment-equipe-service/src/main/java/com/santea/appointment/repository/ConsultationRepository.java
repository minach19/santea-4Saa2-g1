
package com.santea.appointment.repository;

import com.santea.appointment.model.Consultation;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface ConsultationRepository
        extends MongoRepository<Consultation, String> {

    Optional<Consultation> findByRendezVousId(String rendezVousId);

}
