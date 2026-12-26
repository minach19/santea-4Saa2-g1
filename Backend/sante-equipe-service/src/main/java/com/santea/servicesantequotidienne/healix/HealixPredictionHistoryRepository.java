package com.santea.servicesantequotidienne.healix;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface HealixPredictionHistoryRepository extends JpaRepository<HealixPredictionHistory, Long> {
    List<HealixPredictionHistory> findTop50ByPatientIdOrderByCreatedAtDesc(Long patientId);
}
