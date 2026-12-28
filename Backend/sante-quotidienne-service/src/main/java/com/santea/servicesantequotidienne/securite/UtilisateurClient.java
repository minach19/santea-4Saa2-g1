package com.santea.servicesantequotidienne.securite;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cloud.client.ServiceInstance;
import org.springframework.cloud.client.loadbalancer.LoadBalancerClient;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.util.Set;

/** Numero SANTEA de l'utilisateur connecte : le jeton Keycloak ne le contient pas, user-service le connait. */
@Component
public class UtilisateurClient {

    private static final Logger log = LoggerFactory.getLogger(UtilisateurClient.class);

    record Profil(Long id, String statut) { }

    private final LoadBalancerClient eureka;
    private final RestClient http;

    public UtilisateurClient(LoadBalancerClient eureka) {
        this.eureka = eureka;
        SimpleClientHttpRequestFactory delais = new SimpleClientHttpRequestFactory();
        delais.setConnectTimeout(3000);
        delais.setReadTimeout(5000);
        this.http = RestClient.builder().requestFactory(delais).build();
    }

    /** En cas de doute, l'acces est refuse : jamais de donnees si user-service ne repond pas. */
    public Long numero(String jeton) {
        Profil profil;
        try {
            ServiceInstance user = eureka.choose("user");
            if (user == null) throw indisponible("aucune instance dans Eureka");
            profil = http.get().uri(user.getUri() + "/api/users/me").headers(h -> h.setBearerAuth(jeton)).retrieve().body(Profil.class);
        } catch (HttpClientErrorException e) {
            throw new AccessDeniedException("Compte sans profil SANTEA");
        } catch (RestClientException e) {
            throw indisponible(e.getMessage());
        }
        if (profil == null || profil.id() == null || !"ACTIF".equals(profil.statut())) throw new AccessDeniedException("Compte inactif");
        return profil.id();
    }

    /** Patients du medecin connecte, connus du service des rendez-vous. */
    public Set<Long> patientsDuMedecin(String jeton) {
        try {
            ServiceInstance rendezVous = eureka.choose("appointment");
            if (rendezVous == null) throw indisponible("aucune instance des rendez-vous dans Eureka");
            Set<Long> patients = http.get().uri(rendezVous.getUri() + "/api/rendezvous/mes-patients").headers(h -> h.setBearerAuth(jeton))
                    .retrieve().body(new ParameterizedTypeReference<Set<Long>>() { });
            return patients == null ? Set.of() : patients;
        } catch (HttpClientErrorException e) {
            throw new AccessDeniedException("Patients du medecin inaccessibles");
        } catch (RestClientException e) {
            throw indisponible(e.getMessage());
        }
    }

    private static ResponseStatusException indisponible(String cause) {
        log.error("Verification de l'acces impossible : {}", cause);
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Verification de l'acces indisponible, reessayez plus tard");
    }
}
