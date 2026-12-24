package org.example.coaching.exception;

import java.util.Map;

/**
 * Levee quand patientId ou coachId est refuse par User Service (traduite en HTTP 400).
 * erreurs : champ (patientId, coachId) -> raison du refus.
 */
public class UtilisateurInvalideException extends RuntimeException {

    private final transient Map<String, String> erreurs;

    public UtilisateurInvalideException(Map<String, String> erreurs) {
        super("Utilisateur invalide : " + erreurs);
        this.erreurs = erreurs;
    }

    public Map<String, String> getErreurs() {
        return erreurs;
    }
}
