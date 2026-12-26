
package tn.esprit.sante.user.repositories;

import tn.esprit.sante.user.entities.Role;
import tn.esprit.sante.user.entities.StatutCompte;
import tn.esprit.sante.user.entities.User;

import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends MongoRepository<User, Long> {

    // Rechercher un utilisateur par email
    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    // Rechercher les utilisateurs par role
    List<User> findByRole(Role role);

    // Rechercher les utilisateurs par role et statut
    List<User> findByRoleAndStatut(Role role, StatutCompte statut);

    // Rechercher les utilisateurs actifs par role, triés par nom et prénom
    List<User> findByRoleAndStatutOrderByNomAscPrenomAsc(
            Role role,
            StatutCompte statut
    );

    // Rechercher par nom ou prenom
    List<User> findByNomContainingIgnoreCaseOrPrenomContainingIgnoreCase(
            String nom,
            String prenom
    );

    // Compter les utilisateurs par role
    long countByRole(Role role);

    // ==========================================
    // RELATION PATIENT - NUTRITIONNISTE
    // ==========================================

    // Recuperer les patients d'un nutritionniste
    List<User> findByRoleAndNutritionnisteId(
            Role role,
            Long nutritionnisteId
    );

    // Compter les patients d'un nutritionniste
    long countByRoleAndNutritionnisteId(
            Role role,
            Long nutritionnisteId
    );

    // ==========================================
    // RELATION PATIENT - MEDECIN
    // ==========================================

    // Recuperer les patients d'un medecin
    List<User> findByRoleAndMedecinId(
            Role role,
            Long medecinId
    );

    // Compter les patients d'un medecin
    long countByRoleAndMedecinId(
            Role role,
            Long medecinId
    );
}
