package tn.esprit.sante.user.clients;

import feign.RequestInterceptor;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.context.annotation.Bean;
import org.springframework.http.HttpHeaders;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

import java.util.List;
import java.util.Map;

/**
 * Communication SYNCHRONE : User Service -> Appointment Service (OpenFeign).
 * Avant de supprimer un patient ou un medecin, on verifie qu'il n'a pas
 * de rendez-vous en cours (PENDING ou CONFIRMED).
 *
 * name = nom Eureka du service Appointment (a confirmer avec la responsable Appointment).
 * Les URL sont a aligner avec son API.
 */
@FeignClient(name = "${sante.services.appointment}", configuration = AppointmentClient.JetonTransmis.class)
public interface AppointmentClient {

    @GetMapping("/api/rendezvous/patient/{patientId}")
    List<Map<String, Object>> rendezVousDuPatient(@PathVariable("patientId") Long patientId);

    @GetMapping("/api/rendezvous/medecin/{doctorId}")
    List<Map<String, Object>> rendezVousDuMedecin(@PathVariable("doctorId") Long doctorId);

    /** Appointment exige une connexion : on transmet le jeton de l'administrateur qui fait la demande. */
    class JetonTransmis {
        @Bean
        RequestInterceptor jetonDeLAdministrateur() {
            return requete -> {
                if (SecurityContextHolder.getContext().getAuthentication() instanceof JwtAuthenticationToken connexion)
                    requete.header(HttpHeaders.AUTHORIZATION, "Bearer " + connexion.getToken().getTokenValue());
            };
        }
    }
}
