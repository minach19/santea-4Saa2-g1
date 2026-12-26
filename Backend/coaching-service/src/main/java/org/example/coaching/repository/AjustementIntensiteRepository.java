package org.example.coaching.repository;

import org.example.coaching.entity.AjustementIntensite;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AjustementIntensiteRepository extends JpaRepository<AjustementIntensite, Long> {

    List<AjustementIntensite> findByProgrammeIdOrderByIdDesc(Long programmeId);

    Optional<AjustementIntensite> findFirstByProgrammeIdOrderByIdDesc(Long programmeId);
}
