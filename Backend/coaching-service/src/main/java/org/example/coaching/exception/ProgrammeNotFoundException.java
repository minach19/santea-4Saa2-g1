package org.example.coaching.exception;

/**
 * Levee quand un programme demande n'existe pas (traduite en HTTP 404).
 */
public class ProgrammeNotFoundException extends RuntimeException {

    public ProgrammeNotFoundException(Long id) {
        super("Programme introuvable avec l'id " + id);
    }
}
