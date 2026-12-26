package tn.esprit.sante.analyse.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.sante.analyse.entities.AppareilPush;

import java.util.List;
import java.util.Optional;

public interface AppareilPushRepository extends JpaRepository<AppareilPush, Long> {
    List<AppareilPush> findByUserId(Long userId);
    Optional<AppareilPush> findByJeton(String jeton);
}
