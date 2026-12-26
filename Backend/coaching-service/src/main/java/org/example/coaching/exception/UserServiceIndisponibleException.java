package org.example.coaching.exception;

/**
 * Levee quand User Service ne permet pas de verifier un utilisateur (traduite en HTTP 503) :
 * absent d'Eureka, arrete, trop lent, en erreur, ou reponse inexploitable.
 */
public class UserServiceIndisponibleException extends RuntimeException {

    public UserServiceIndisponibleException(Throwable cause) {
        super("User Service indisponible : impossible de verifier le patient et le coach. "
                + "Rien n'a ete enregistre, reessayez plus tard.", cause);
    }
}
