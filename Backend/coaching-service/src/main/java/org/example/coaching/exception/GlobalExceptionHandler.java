package org.example.coaching.exception;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;
import tools.jackson.databind.exc.InvalidFormatException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Transforme les erreurs en reponses JSON claires (format standard ProblemDetail, RFC 9457).
 * Les erreurs techniques de Spring MVC (id non numerique...) donnent deja un 400
 * grace a ResponseEntityExceptionHandler.
 */
@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {

    /** 404 : programme inexistant. */
    @ExceptionHandler(ProgrammeNotFoundException.class)
    public ProblemDetail handleProgrammeNotFound(ProgrammeNotFoundException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        problem.setTitle("Programme introuvable");
        return problem;
    }

    /** 404 : seance inexistante. */
    @ExceptionHandler(SeanceNotFoundException.class)
    public ProblemDetail handleSeanceNotFound(SeanceNotFoundException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        problem.setTitle("Seance introuvable");
        return problem;
    }

    /** 400 : regle metier non respectee (ex. seance hors de la periode du programme). */
    @ExceptionHandler(RegleMetierException.class)
    public ProblemDetail handleRegleMetier(RegleMetierException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, ex.getMessage());
        problem.setTitle("Regle metier non respectee");
        return problem;
    }

    /** 400 : patient ou coach inexistant, inactif ou avec un mauvais role. */
    @ExceptionHandler(UtilisateurInvalideException.class)
    public ProblemDetail handleUtilisateurInvalide(UtilisateurInvalideException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,
                "Le patient ou le coach indique n'est pas valide");
        problem.setTitle("Utilisateur invalide");
        problem.setProperty("erreurs", ex.getErreurs());
        return problem;
    }

    /** 503 : User Service ne repond pas correctement, rien n'est enregistre. */
    @ExceptionHandler(UserServiceIndisponibleException.class)
    public ProblemDetail handleUserServiceIndisponible(UserServiceIndisponibleException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE, ex.getMessage());
        problem.setTitle("User Service indisponible");
        return problem;
    }

    /** 503 : Nutrition Service ne repond pas correctement. */
    @ExceptionHandler(NutritionServiceIndisponibleException.class)
    public ProblemDetail handleNutritionIndisponible(NutritionServiceIndisponibleException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE, ex.getMessage());
        problem.setTitle("Nutrition Service indisponible");
        return problem;
    }

    /** 401 ou 403 : Nutrition Service refuse le jeton ou les droits de l'appelant. */
    @ExceptionHandler(NutritionAccesRefuseException.class)
    public ResponseEntity<ProblemDetail> handleNutritionAccesRefuse(NutritionAccesRefuseException ex) {
        HttpStatus statut = ex.isNonAuthentifie() ? HttpStatus.UNAUTHORIZED : HttpStatus.FORBIDDEN;
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(statut, ex.getMessage());
        problem.setTitle("Acces refuse par Nutrition Service");
        ResponseEntity.BodyBuilder reponse = ResponseEntity.status(statut);
        if (ex.isNonAuthentifie()) {
            reponse.header(HttpHeaders.WWW_AUTHENTICATE, "Bearer");
        }
        return reponse.body(problem);
    }

    /** 400 : un ou plusieurs champs ne respectent pas les validations du DTO. */
    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException ex,
                                                                  HttpHeaders headers,
                                                                  HttpStatusCode status,
                                                                  WebRequest request) {
        Map<String, String> erreurs = new LinkedHashMap<>();
        for (FieldError error : ex.getBindingResult().getFieldErrors()) {
            // La regle de coherence des dates porte sur dateFin cote client
            String champ = "periodeValide".equals(error.getField()) ? "dateFin" : error.getField();
            erreurs.putIfAbsent(champ, error.getDefaultMessage());
        }
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,
                "Les donnees envoyees sont invalides");
        problem.setTitle("Erreur de validation");
        problem.setProperty("erreurs", erreurs);
        return ResponseEntity.badRequest().body(problem);
    }

    /**
     * 400 : corps JSON absent ou mal forme, valeur d'enumeration inconnue (statut, niveau, intensite)
     * ou date mal ecrite. Le message indique les valeurs ou le format attendus.
     */
    @Override
    protected ResponseEntity<Object> handleHttpMessageNotReadable(HttpMessageNotReadableException ex,
                                                                  HttpHeaders headers,
                                                                  HttpStatusCode status,
                                                                  WebRequest request) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, decrire(ex));
        problem.setTitle("Requete illisible");
        return ResponseEntity.badRequest().body(problem);
    }

    /** Cherche dans les causes Jackson le type attendu pour produire un message utile. */
    private static String decrire(Throwable ex) {
        for (Throwable t = ex; t != null; t = t.getCause()) {
            if (t instanceof InvalidFormatException ife && estDecimalPourEntier(ife)) {
                return champ(ife) + "nombre entier attendu (valeur recue : " + ife.getValue() + ")";
            }
            Class<?> cible = typeCible(t);
            if (cible == null) {
                continue;
            }
            if (cible.isEnum()) {
                String valeurs = Arrays.stream(cible.getEnumConstants())
                        .map(Object::toString)
                        .collect(Collectors.joining(", "));
                return "Valeur invalide pour " + cible.getSimpleName() + ". Valeurs autorisees : " + valeurs;
            }
            if (cible == LocalDate.class) {
                return "Date invalide : format attendu AAAA-MM-JJ (ex. 2026-12-01)";
            }
            if (cible == LocalDateTime.class) {
                return "Date et heure invalides : format attendu AAAA-MM-JJTHH:MM:SS (ex. 2026-12-01T18:30:00)";
            }
        }
        return "Corps de requete JSON absent ou mal forme";
    }

    /** Nombre decimal recu pour un champ Long ou Integer (ex. "patientId": 1.9). */
    private static boolean estDecimalPourEntier(InvalidFormatException e) {
        Class<?> cible = e.getTargetType();
        boolean entier = cible == Long.class || cible == Integer.class;
        Object valeur = e.getValue();
        boolean decimal = valeur instanceof Double || valeur instanceof Float || valeur instanceof BigDecimal;
        return entier && decimal;
    }

    /** Nom du champ JSON en cause suivi de " : ", ou chaine vide s'il est inconnu. */
    private static String champ(InvalidFormatException e) {
        if (e.getPath().isEmpty()) {
            return "";
        }
        String nom = e.getPath().get(e.getPath().size() - 1).getPropertyName();
        return nom == null ? "" : nom + " : ";
    }

    /** Type attendu par Jackson (getTargetType), sans dependre de la version de Jackson. */
    private static Class<?> typeCible(Throwable t) {
        try {
            Object type = t.getClass().getMethod("getTargetType").invoke(t);
            return (type instanceof Class<?> c) ? c : null;
        } catch (ReflectiveOperationException e) {
            return null;
        }
    }
}
