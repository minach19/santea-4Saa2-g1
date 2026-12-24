package com.santea.servicesantequotidienne.googlehealth;

import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface GoogleHealthDailyDataRepository extends JpaRepository<GoogleHealthDailyData, Long> {
    Optional<GoogleHealthDailyData> findByPatientIdAndDate(Long patientId, LocalDate date);
    List<GoogleHealthDailyData> findByPatientIdAndDateBetweenOrderByDateAsc(Long patientId, LocalDate start, LocalDate end);
}
