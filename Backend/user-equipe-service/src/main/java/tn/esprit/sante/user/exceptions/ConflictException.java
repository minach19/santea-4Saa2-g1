package tn.esprit.sante.user.exceptions;

/** 409 : email deja utilise, suppression impossible... */
public class ConflictException extends RuntimeException {
    public ConflictException(String message) { super(message); }
}
