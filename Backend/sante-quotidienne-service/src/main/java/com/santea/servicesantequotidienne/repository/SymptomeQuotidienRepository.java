package com.santea.servicesantequotidienne.repository;

import com.santea.servicesantequotidienne.entity.SymptomeQuotidien;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.Query;

@Repository
public interface SymptomeQuotidienRepository extends JpaRepository<SymptomeQuotidien, Long> {
    List<SymptomeQuotidien> findByJourneeSanteId(Long journeeSanteId);
    List<SymptomeQuotidien> findByUserIdAndDate(Long userId, LocalDate date);
    List<SymptomeQuotidien> findByJourneeSante_UserIdAndJourneeSante_DateBetween(Long userId, LocalDate debut, LocalDate fin);
    @Query("select s.journeeSante.userId from SymptomeQuotidien s where s.id = ?1")
    Optional<Long> proprietaire(Long id);
    long countByUserIdAndSymptomeId(Long userId, Long symptomeId);
}