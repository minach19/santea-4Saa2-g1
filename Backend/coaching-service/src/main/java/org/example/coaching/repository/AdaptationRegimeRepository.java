package org.example.coaching.repository;

import org.example.coaching.entity.AdaptationRegime;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface AdaptationRegimeRepository extends JpaRepository<AdaptationRegime, Long> {

    Optional<AdaptationRegime> findByProgrammeId(Long programmeId);
}
