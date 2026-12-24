package com.santea.servicesantequotidienne.googlehealth;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface GoogleHealthConnectionRepository extends JpaRepository<GoogleHealthConnection, Long> {
    Optional<GoogleHealthConnection> findByPatientId(Long patientId);
    void deleteByPatientId(Long patientId);
}
