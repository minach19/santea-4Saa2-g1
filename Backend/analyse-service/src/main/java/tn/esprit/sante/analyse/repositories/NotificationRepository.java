package tn.esprit.sante.analyse.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import tn.esprit.sante.analyse.entities.Notification;

import java.util.List;

public interface NotificationRepository extends JpaRepository<Notification, Long> {
    List<Notification> findTop30ByUserIdOrderByIdDesc(Long userId);
    boolean existsByEventId(String eventId);

    /** Le filtre sur userId empeche de toucher aux notifications d'un autre patient. */
    @Modifying
    @Query("update Notification n set n.lue = true where n.userId = :userId and n.lue = false and (:id is null or n.id = :id)")
    int marquerLues(@Param("userId") Long userId, @Param("id") Long id);

    @Modifying
    @Query("delete from Notification n where n.resultatId = :resultatId")
    void supprimerParResultat(@Param("resultatId") Long resultatId);
}
