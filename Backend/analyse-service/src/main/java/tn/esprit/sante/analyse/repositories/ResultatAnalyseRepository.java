package tn.esprit.sante.analyse.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import tn.esprit.sante.analyse.entities.ResultatAnalyse;

import java.util.List;

public interface ResultatAnalyseRepository extends JpaRepository<ResultatAnalyse, Long> {

    List<ResultatAnalyse> findByAnalyseId(Long analyseId);

    boolean existsByAnalyseId(Long analyseId);

    /** Filtres optionnels : ?userId=&analyseId= */
    @Query("select r from ResultatAnalyse r "
            + "where (:userId is null or r.userId = :userId) "
            + "and (:analyseId is null or r.analyse.id = :analyseId)")
    List<ResultatAnalyse> rechercher(@Param("userId") Long userId, @Param("analyseId") Long analyseId);
}
