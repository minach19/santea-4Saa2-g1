package org.example.coaching.repository;

import org.example.coaching.entity.Seance;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Acces aux donnees de la table seance.
 * JpaRepository fournit deja save, findAll, findById, delete...
 */
public interface SeanceRepository extends JpaRepository<Seance, Long> {
}
