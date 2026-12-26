package tn.esprit.sante.analyse.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.sante.analyse.entities.Bilan;

import java.util.List;
import java.util.Optional;

public interface BilanRepository extends JpaRepository<Bilan, Long> {

    List<Bilan> findTop10ByUserIdOrderByIdDesc(Long userId);

    Optional<Bilan> findByIdAndUserId(Long id, Long userId);
}
