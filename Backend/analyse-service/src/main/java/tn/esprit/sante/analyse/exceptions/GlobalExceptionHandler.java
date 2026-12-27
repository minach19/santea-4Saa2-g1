package tn.esprit.sante.analyse.exceptions;

import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

import java.net.URI;
import java.util.stream.Collectors;

/**
 * Erreurs au format Problem Details (RFC 9457) : application/problem+json
 * avec type, title, status, detail, instance. Jamais de stack trace ni de message SQL.
 */
@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<ProblemDetail> notFound(ResourceNotFoundException ex, HttpServletRequest req) {
        return probleme(HttpStatus.NOT_FOUND, ex.getMessage(), req);
    }

    @ExceptionHandler(NonAuthentifieException.class)
    public ResponseEntity<ProblemDetail> nonAuthentifie(NonAuthentifieException ex, HttpServletRequest req) {
        return probleme(HttpStatus.UNAUTHORIZED, ex.getMessage(), req);
    }

    @ExceptionHandler(ConflictException.class)
    public ResponseEntity<ProblemDetail> conflict(ConflictException ex, HttpServletRequest req) {
        return probleme(HttpStatus.CONFLICT, ex.getMessage(), req);
    }

    @ExceptionHandler(ServiceIndisponibleException.class)
    public ResponseEntity<ProblemDetail> indisponible(ServiceIndisponibleException ex, HttpServletRequest req) {
        return probleme(HttpStatus.SERVICE_UNAVAILABLE, ex.getMessage(), req);
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ProblemDetail> refuse(AccessDeniedException ex, HttpServletRequest req) {
        return probleme(HttpStatus.FORBIDDEN, ex.getMessage(), req);
    }

    /** Toute autre erreur : detail generique cote client, details dans les logs. */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ProblemDetail> erreurInterne(Exception ex, HttpServletRequest req) {
        log.error("Erreur interne sur {}", req.getRequestURI(), ex);
        return probleme(HttpStatus.INTERNAL_SERVER_ERROR, "Erreur interne du serveur", req);
    }

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException ex,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        String detail = ex.getBindingResult().getFieldErrors().stream()
                .map(e -> e.getField() + " : " + e.getDefaultMessage())
                .collect(Collectors.joining(", "));
        return handleExceptionInternal(ex, createProblemDetail(ex, status, detail, null, null, request),
                headers, status, request);
    }

    @Override
    protected ResponseEntity<Object> handleHttpMessageNotReadable(HttpMessageNotReadableException ex,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        log.warn("JSON illisible : {}", ex.getMessage());
        String detail = "JSON invalide (verifier les champs et les dates au format AAAA-MM-JJ)";
        return handleExceptionInternal(ex, createProblemDetail(ex, status, detail, null, null, request),
                headers, status, request);
    }

    private ResponseEntity<ProblemDetail> probleme(HttpStatus status, String detail, HttpServletRequest req) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(status, detail);
        pd.setTitle(status.getReasonPhrase());
        pd.setInstance(URI.create(req.getRequestURI()));
        return ResponseEntity.status(status).body(pd);
    }
}
