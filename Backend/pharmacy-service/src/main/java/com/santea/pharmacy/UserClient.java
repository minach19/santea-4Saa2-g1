package com.santea.pharmacy;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.server.ResponseStatusException;

import java.util.function.Supplier;

@Component
public class UserClient {
    static final String ROLE_PHARMACIEN = "PHARMACIEN";

    private final RestClient client;

    public UserClient(RestClient.Builder loadBalancedBuilder) {
        this.client = loadBalancedBuilder.baseUrl("http://user").build();
    }

    public void verifierPharmacien(Long id) {
        UserVerification verification = appeler(() -> client.get()
                .uri("/api/users/{id}/verification?role={role}", id, ROLE_PHARMACIEN)
                .retrieve().body(UserVerification.class));
        if (verification == null || !verification.existe()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Utilisateur " + id + " introuvable");
        }
        if (!verification.actif()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Le compte de l'utilisateur " + id + " est suspendu");
        }
        if (!verification.roleValide()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "L'utilisateur " + id + " n'a pas le rôle " + ROLE_PHARMACIEN + " (rôle actuel : " + verification.role() + ")");
        }
    }

    /** User Service refuse (403) le jeton d'un compte suspendu ; 503 s'il est injoignable. */
    public void verifierCompteActif() {
        appeler(() -> avecJeton(client.get().uri("/api/users/me")).retrieve().toBodilessEntity());
    }

    public UserSummary resume(Long id) {
        if (id == null) {
            return null;
        }
        try {
            return appeler(() -> avecJeton(client.get().uri("/api/users/{id}", id)).retrieve().body(UserSummary.class));
        } catch (ResponseStatusException e) {
            if (e.getStatusCode().value() == HttpStatus.NOT_FOUND.value()) {
                return null;
            }
            throw e;
        }
    }

    private RestClient.RequestHeadersSpec<?> avecJeton(RestClient.RequestHeadersSpec<?> requete) {
        RequestAttributes attributs = RequestContextHolder.getRequestAttributes();
        if (attributs instanceof ServletRequestAttributes servlet) {
            String jeton = servlet.getRequest().getHeader(HttpHeaders.AUTHORIZATION);
            if (jeton != null) {
                requete.header(HttpHeaders.AUTHORIZATION, jeton);
            }
        }
        return requete;
    }

    private <R> R appeler(Supplier<R> appel) {
        try {
            return appel.get();
        } catch (HttpStatusCodeException e) {
            if (e.getStatusCode().is5xxServerError()) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Service utilisateur indisponible, réessayez plus tard", e);
            }
            if (e.getStatusCode().value() == HttpStatus.NOT_FOUND.value()) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Utilisateur introuvable", e);
            }
            throw new ResponseStatusException(e.getStatusCode(), "Le service utilisateur a refusé la requête", e);
        } catch (RestClientException | IllegalStateException e) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Service utilisateur indisponible, réessayez plus tard", e);
        }
    }
}
