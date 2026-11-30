package com.santea.servicesantequotidienne.repository;

import com.santea.servicesantequotidienne.entity.JourneeSante;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface JourneeSanteRepository extends JpaRepository<JourneeSante, Long> {
    Optional<JourneeSante> findByUserIdAndDate(Long userId, LocalDate date);
    List<JourneeSante> findByUserIdOrderByDateDesc(Long userId);
    List<JourneeSante> findByUserIdAndDateBetweenOrderByDateDesc(Long userId, LocalDate startDate, LocalDate endDate);
}