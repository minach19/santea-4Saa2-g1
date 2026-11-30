package tn.esprit.sante.user.config;

import tn.esprit.sante.user.entities.Role;
import tn.esprit.sante.user.entities.StatutCompte;
import tn.esprit.sante.user.entities.User;
import tn.esprit.sante.user.repositories.UserRepository;
import tn.esprit.sante.user.services.SequenceGeneratorService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Donnees de test dans user_db (seulement si la base est vide).
 * Ids fixes 1 a 7 : toute l'equipe peut les utiliser pour tester.
 */
@Component
@ConditionalOnProperty(name = "sante.seed.enabled", havingValue = "true")
public class DataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    private final UserRepository userRepository;
    private final SequenceGeneratorService sequenceGenerator;

    public DataSeeder(UserRepository userRepository, SequenceGeneratorService sequenceGenerator) {
        this.userRepository = userRepository;
        this.sequenceGenerator = sequenceGenerator;
    }

    @Override
    public void run(String... args) {
        if (userRepository.count() > 0) {
            log.info("user_db contient deja des utilisateurs : seed ignore");
            return;
        }
        ajouter("Ben Ali", "Sami", "sami.benali@santea.tn", "+216 22 111 111", LocalDate.of(1995, 3, 12), Role.PATIENT, null);
        ajouter("Trabelsi", "Amira", "amira.trabelsi@santea.tn", "+216 22 222 222", LocalDate.of(1980, 7, 2), Role.MEDECIN, "Medecine generale");
        ajouter("Gharbi", "Leila", "leila.gharbi@santea.tn", "+216 22 333 333", LocalDate.of(1988, 1, 20), Role.NUTRITIONNISTE, "Nutrition clinique");
        ajouter("Mansour", "Karim", "karim.mansour@santea.tn", "+216 22 444 444", LocalDate.of(1990, 11, 5), Role.COACH, "Remise en forme");
        ajouter("Jaziri", "Hela", "hela.jaziri@santea.tn", "+216 22 555 555", LocalDate.of(1985, 9, 18), Role.PHARMACIEN, null);
        ajouter("Belhassen", "Emna", "admin@santea.tn", "+216 22 666 666", LocalDate.of(2002, 5, 1), Role.ADMIN, null);
        ajouter("Saidi", "Yassine", "yassine.saidi@santea.tn", "+216 22 777 777", LocalDate.of(2000, 4, 9), Role.PATIENT, null);
        log.info("7 utilisateurs de test inseres dans user_db (ids 1 a 7)");
    }

    private void ajouter(String nom, String prenom, String email, String tel, LocalDate naissance,
                         Role role, String specialite) {
        User u = new User();
        u.setId(sequenceGenerator.prochainId(SequenceGeneratorService.USERS_SEQUENCE));
        u.setNom(nom);
        u.setPrenom(prenom);
        u.setEmail(email);
        u.setTelephone(tel);
        u.setDateNaissance(naissance);
        u.setRole(role);
        u.setSpecialite(specialite);
        u.setStatut(StatutCompte.ACTIF);
        u.setDateCreation(LocalDateTime.now());
        userRepository.save(u);
    }
}
