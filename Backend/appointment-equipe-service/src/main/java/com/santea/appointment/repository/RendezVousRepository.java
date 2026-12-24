
package com.santea.appointment.repository;

import com.santea.appointment.model.RendezVous;
import com.santea.appointment.enums.StatusRendezVous;

import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface RendezVousRepository
        extends MongoRepository<RendezVous, String> {

    // Rechercher les rendez-vous d'un patient
    List<RendezVous> findByPatientId(String patientId);

    // Rechercher les rendez-vous d'un médecin
    List<RendezVous> findByDoctorId(String doctorId);

    // Rechercher les rendez-vous d'un nutritionniste
    List<RendezVous> findByNutritionistId(String nutritionistId);

    // Rechercher les rendez-vous selon leur statut
    List<RendezVous> findByStatus(StatusRendezVous status);

    // Vérifier les disponibilités d'un médecin
    List<RendezVous> findByDoctorIdAndDateRendezVous(
            String doctorId,
            String dateRendezVous
    );

    // Vérifier les disponibilités d'un nutritionniste
    List<RendezVous> findByNutritionistIdAndDateRendezVous(
            String nutritionistId,
            String dateRendezVous
    );
}
