package tn.esprit.sante.analyse.clients;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tn.esprit.sante.analyse.exceptions.ServiceIndisponibleException;

import java.util.Set;

/** Patients du medecin connecte : le service des rendez-vous les connait. En cas de doute, l'acces est refuse. */
@Component
public class PatientsClient {

    private static final Logger log = LoggerFactory.getLogger(PatientsClient.class);

    private final RestClient http;

    public PatientsClient(RestClient.Builder loadBalancedBuilder) {
        SimpleClientHttpRequestFactory delais = new SimpleClientHttpRequestFactory();
        delais.setConnectTimeout(3000);
        delais.setReadTimeout(10000);
        this.http = loadBalancedBuilder.clone().baseUrl("http://appointment").requestFactory(delais).build();
    }

    public Set<Long> duMedecin(String jeton) {
        try {
            Set<Long> patients = http.get().uri("/api/rendezvous/mes-patients").headers(h -> h.setBearerAuth(jeton))
                    .retrieve().body(new ParameterizedTypeReference<Set<Long>>() { });
            return patients == null ? Set.of() : patients;
        } catch (HttpClientErrorException e) {
            throw new AccessDeniedException("Patients du medecin inaccessibles");
        } catch (RestClientException | IllegalStateException e) {
            log.error("Appel au service des rendez-vous impossible : {}", e.getMessage());
            throw new ServiceIndisponibleException("Service des rendez-vous indisponible, reessayez plus tard");
        }
    }
}
