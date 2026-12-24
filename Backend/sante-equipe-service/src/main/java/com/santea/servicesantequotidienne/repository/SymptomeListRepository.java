package com.santea.servicesantequotidienne.repository;

import com.santea.servicesantequotidienne.entity.SymptomeList;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SymptomeListRepository extends JpaRepository<SymptomeList, Long> {
    Optional<SymptomeList> findByNomSymptome(String nomSymptome);
    List<SymptomeList> findByNomSymptomeContainingIgnoreCase(String motCle);
}