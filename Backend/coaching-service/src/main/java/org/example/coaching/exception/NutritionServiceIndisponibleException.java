package org.example.coaching.exception;

/**
 * Levee quand Nutrition Service ne peut pas fournir les plans (traduite en HTTP 503) :
 * absent d'Eureka, arrete, trop lent, en erreur, ou reponse inexploitable.
 */
public class NutritionServiceIndisponibleException extends RuntimeException {

    public NutritionServiceIndisponibleException(Throwable cause) {
        super("Nutrition Service indisponible : impossible de consulter les plans nutritionnels. "
                + "Reessayez plus tard.", cause);
    }
}
