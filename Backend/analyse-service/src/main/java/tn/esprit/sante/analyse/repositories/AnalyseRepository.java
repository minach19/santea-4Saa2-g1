package tn.esprit.sante.analyse.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.sante.analyse.entities.Analyse;

public interface AnalyseRepository extends JpaRepository<Analyse, Long> {
}
