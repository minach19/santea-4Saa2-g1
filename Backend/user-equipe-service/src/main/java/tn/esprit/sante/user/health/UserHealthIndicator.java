package tn.esprit.sante.user.health;

import tn.esprit.sante.user.entities.Role;
import tn.esprit.sante.user.repositories.UserRepository;
import org.springframework.boot.actuate.health.Health;
import org.springframework.boot.actuate.health.HealthIndicator;
import org.springframework.stereotype.Component;

/** Atelier Observabilite : HealthIndicator personnalise "users" dans /actuator/health. */
@Component("users")
public class UserHealthIndicator implements HealthIndicator {

    private final UserRepository userRepository;

    public UserHealthIndicator(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public Health health() {
        try {
            long admins = userRepository.countByRole(Role.ADMIN);
            Health.Builder b = Health.up()
                    .withDetail("base", "user_db")
                    .withDetail("utilisateurs", userRepository.count())
                    .withDetail("admins", admins);
            if (admins == 0) b.withDetail("alerte", "Aucun administrateur dans la plateforme");
            return b.build();
        } catch (Exception e) {
            return Health.down().withDetail("base", "user_db").withDetail("erreur", e.getMessage()).build();
        }
    }
}
