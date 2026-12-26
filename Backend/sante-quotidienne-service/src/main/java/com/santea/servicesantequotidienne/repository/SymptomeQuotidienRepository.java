package com.santea.servicesantequotidienne.repository;

import com.santea.servicesantequotidienne.entity.SymptomeQuotidien;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

@Repository
public interface SymptomeQuotidienRepository extends JpaRepository<SymptomeQuotidien, Long> {
    List<SymptomeQuotidien> findByJourneeSanteId(Long journeeSanteId);
    List<SymptomeQuotidien> findByUserIdAndDate(Long userId, LocalDate date);
    List<SymptomeQuotidien> findByJourneeSante_UserIdAndJourneeSante_DateBetween(Long userId, LocalDate debut, LocalDate fin);
    long countByUserIdAndSymptomeId(Long userId, Long symptomeId);
}