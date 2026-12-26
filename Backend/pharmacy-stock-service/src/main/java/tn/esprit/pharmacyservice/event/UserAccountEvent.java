package tn.esprit.pharmacyservice.event;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Message publie par User Service sur sante.exchange (user.status.changed, user.deleted).
 * Copie locale de la structure (pas de dependance de code entre microservices) :
 * {eventId, type, userId, nom, prenom, email, role, statut, date}. Champs inutiles ignores.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@JsonIgnoreProperties(ignoreUnknown = true)
public class UserAccountEvent {
    private String eventId;
    /** USER_STATUS_CHANGED | USER_DELETED */
    private String type;
    private Long userId;
    private String role;
    /** ACTIF | SUSPENDU */
    private String statut;
}
