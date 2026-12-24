package org.example.coaching.exception;

import lombok.Getter;

/**
 * Levee quand Nutrition Service refuse l'appelant : jeton absent ou invalide (traduite en HTTP 401),
 * ou droits insuffisants (traduite en HTTP 403).
 */
@Getter
public class NutritionAccesRefuseException extends RuntimeException {

    /** true : pas authentifie (401) ; false : authentifie mais sans les droits (403). */
    private final boolean nonAuthentifie;

    public NutritionAccesRefuseException(boolean nonAuthentifie, Throwable cause) {
        super(nonAuthentifie
                ? "Nutrition Service demande un jeton valide (en-tete Authorization: Bearer ...)"
                : "Nutrition Service n'autorise pas cet utilisateur a consulter les plans nutritionnels", cause);
        this.nonAuthentifie = nonAuthentifie;
    }
}
