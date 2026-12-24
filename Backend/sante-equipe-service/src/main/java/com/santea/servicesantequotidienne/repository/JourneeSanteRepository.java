
package com.santea.servicesantequotidienne.repository;

import com.santea.servicesantequotidienne.entity.JourneeSante;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

@Repository
public interface JourneeSanteRepository
        extends JpaRepository<JourneeSante, Long> {

    // Récupérer toutes les journées d'un utilisateur
    List<JourneeSante> findByUserId(Long userId);

    // Récupérer les journées d'un utilisateur pour une date précise
    List<JourneeSante> findByUserIdAndDate(Long userId, LocalDate date);
}
