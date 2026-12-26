package org.example.coaching.exception;

/**
 * Levee quand une regle metier n'est pas respectee (traduite en HTTP 400),
 * par exemple une seance prevue en dehors de la periode de son programme.
 */
public class RegleMetierException extends RuntimeException {

    public RegleMetierException(String message) {
        super(message);
    }
}
