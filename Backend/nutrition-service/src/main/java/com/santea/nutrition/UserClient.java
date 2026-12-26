package com.santea.nutrition;

import org.springframework.core.ParameterizedTypeReference;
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

import java.util.List;
import java.util.function.Supplier;

@Component
public class UserClient {
    static final String ROLE = "NUTRITIONNISTE";

    private final RestClient client;

    public UserClient(RestClient.Builder loadBalancedBuilder) {
        this.client = loadBalancedBuilder.baseUrl("http://user").build();
    }

    public List<UserSummary> lister() {
        List<UserDetail> users = appeler(() -> avecJeton(client.get().uri("/api/users?role={role}", ROLE))
                .retrieve().body(new ParameterizedTypeReference<List<UserDetail>>() {}));
        return users == null ? List.of() : users.stream().map(UserDetail::summary).toList();
    }

    public UserSummary parId(Long id) {
        UserDetail user = appeler(() -> avecJeton(client.get().uri("/api/users/{id}", id)).retrieve().body(UserDetail.class));
        if (user == null || !ROLE.equals(user.role())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Nutritionniste " + id + " introuvable");
        }
        return user.summary();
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
            if (e.getStatusCode().value() == 404) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Nutritionniste introuvable", e);
            }
            throw new ResponseStatusException(e.getStatusCode(), "Le service utilisateur a refusé la requête", e);
        } catch (RestClientException | IllegalStateException e) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Service utilisateur indisponible, réessayez plus tard", e);
        }
    }
}
