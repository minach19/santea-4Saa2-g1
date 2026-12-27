package tn.esprit.sante.analyse.clients;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import tn.esprit.sante.analyse.dto.UserDto;
import tn.esprit.sante.analyse.exceptions.NonAuthentifieException;
import tn.esprit.sante.analyse.exceptions.ResourceNotFoundException;
import tn.esprit.sante.analyse.exceptions.ServiceIndisponibleException;

/**
 * Appel synchrone REST vers user-service, par NOM LOGIQUE Eureka (spring.application.name = "user").
 * Ni IP, ni port : Eureka + Spring Cloud LoadBalancer choisissent l'instance.
 */
@Component
public class UserClient {

    private static final Logger log = LoggerFactory.getLogger(UserClient.class);
    private static final String NOM_LOGIQUE = "user";

    private final RestClient restClient;

    public UserClient(RestClient.Builder loadBalancedBuilder) {
        this.restClient = loadBalancedBuilder.baseUrl("http://" + NOM_LOGIQUE).build();
    }

    /** @throws ResourceNotFoundException utilisateur inconnu (404) ; ServiceIndisponibleException si user-service ne repond pas (503) */
    public UserDto trouverParId(Long userId) {
        try {
            RestClient.RequestHeadersSpec<?> requete = restClient.get().uri("/api/users/{id}", userId);
            String jeton = jetonEntrant();
            if (jeton != null) requete = requete.header(HttpHeaders.AUTHORIZATION, jeton);
            return requete.retrieve().body(UserDto.class);
        } catch (HttpClientErrorException.NotFound e) {
            throw new ResourceNotFoundException("Utilisateur " + userId + " introuvable");
        } catch (RestClientException | IllegalStateException e) {
            // IllegalStateException : le LoadBalancer ne trouve aucune instance "user" UP dans Eureka
            log.error("Appel a user-service impossible : {}", e.getMessage());
            throw new ServiceIndisponibleException("Service utilisateur indisponible, reessayez plus tard");
        }
    }

    /** Utilisateur du jeton entrant ; user-service verifie la signature et l'expiration. */
    public UserDto moi() {
        String jeton = jetonEntrant();
        if (jeton == null) throw new NonAuthentifieException("Connexion requise");
        try {
            return restClient.get().uri("/api/users/me").header(HttpHeaders.AUTHORIZATION, jeton).retrieve().body(UserDto.class);
        } catch (HttpClientErrorException.Forbidden e) {
            throw new AccessDeniedException("Compte suspendu");
        } catch (HttpClientErrorException e) {
            throw new NonAuthentifieException("Session expiree ou compte sans profil");
        } catch (RestClientException | IllegalStateException e) {
            log.error("Appel a user-service impossible : {}", e.getMessage());
            throw new ServiceIndisponibleException("Service utilisateur indisponible, reessayez plus tard");
        }
    }

    private static String jetonEntrant() {
        RequestAttributes attributs = RequestContextHolder.getRequestAttributes();
        return attributs instanceof ServletRequestAttributes requete ? requete.getRequest().getHeader(HttpHeaders.AUTHORIZATION) : null;
    }
}
