package tn.esprit.sante.user.clients;

import org.springframework.cloud.openfeign.FeignClient;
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
@FeignClient(name = "${sante.services.appointment}")
public interface AppointmentClient {

    @GetMapping("/api/rendezvous/patient/{patientId}")
    List<Map<String, Object>> rendezVousDuPatient(@PathVariable("patientId") Long patientId);

    @GetMapping("/api/rendezvous/medecin/{doctorId}")
    List<Map<String, Object>> rendezVousDuMedecin(@PathVariable("doctorId") Long doctorId);
}
