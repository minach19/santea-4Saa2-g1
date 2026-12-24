package tn.esprit.sante.user.dto;

import tn.esprit.sante.user.entities.Role;
import tn.esprit.sante.user.entities.StatutCompte;

import java.time.LocalDateTime;

/**
 * Structure des messages publies par User Service sur RabbitMQ.
 * type = USER_CREATED | USER_STATUS_CHANGED | USER_DELETED
 */
public record UserEvent(
        String eventId,
        String type,
        Long userId,
        String nom,
        String prenom,
        String email,
        Role role,
        StatutCompte statut,
        LocalDateTime date) {}
