package org.example.coaching.exception;

/**
 * Levee quand une seance demandee n'existe pas (traduite en HTTP 404).
 */
public class SeanceNotFoundException extends RuntimeException {

    public SeanceNotFoundException(Long id) {
        super("Seance introuvable avec l'id " + id);
    }
}
