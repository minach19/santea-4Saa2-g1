package org.example.coaching.repository;

import org.example.coaching.entity.ProgrammeSportif;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

/**
 * Acces aux donnees de la table programme.
 * JpaRepository fournit deja save, findAll, findById, existsById, deleteById...
 */
public interface ProgrammeRepository extends JpaRepository<ProgrammeSportif, Long> {

    /** Programmes d'un patient (GET /api/coaching/programmes?patientId=...). */
    List<ProgrammeSportif> findByPatientIdOrderByDateDebutDesc(Long patientId);
}
