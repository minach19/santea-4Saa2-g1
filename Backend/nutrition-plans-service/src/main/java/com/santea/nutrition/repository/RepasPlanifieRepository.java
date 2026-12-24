package com.santea.nutrition.repository;

import com.santea.nutrition.entities.RepasPlanifie;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface RepasPlanifieRepository
        extends JpaRepository<RepasPlanifie, Long> {

    List<RepasPlanifie> findByPlan_Id(Long planId);
}