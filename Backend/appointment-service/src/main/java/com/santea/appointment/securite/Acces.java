package com.santea.appointment.securite;

import com.santea.appointment.client.SuiviClient;
import com.santea.appointment.client.UserClient;
import com.santea.appointment.dto.ProfilConnecte;
import com.santea.appointment.dto.RendezVousRequest;
import com.santea.appointment.enums.StatusRendezVous;
import com.santea.appointment.exception.ConsultationNotFoundException;
import com.santea.appointment.exception.RendezVousNotFoundException;
import com.santea.appointment.model.Consultation;
import com.santea.appointment.model.RendezVous;
import com.santea.appointment.repository.ConsultationRepository;
import com.santea.appointment.repository.RendezVousRepository;
import feign.FeignException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Set;
import java.util.TreeSet;

/**
 * Un rendez-vous n'est accessible qu'a son patient et a son medecin. Un medecin lit aussi les rendez-vous de ses patients :
 * ceux qui ont rendez-vous avec lui, ou que l'administration lui a associes. L'administration n'y accede pas.
 * Le role a deja ete verifie par {@link SecurityConfig}. Le rendez-vous d'un autre est repondu "introuvable",
 * comme un numero inconnu : la reponse ne dit pas s'il existe.
 */
@Component
public class Acces {

    private static final Logger log = LoggerFactory.getLogger(Acces.class);

    private static final String NUMERO = Acces.class.getName() + ".numero";

    private final UserClient utilisateurs;
    private final SuiviClient suivi;
    private final RendezVousRepository rendezVous;
    private final ConsultationRepository consultations;

    public Acces(UserClient utilisateurs, SuiviClient suivi, RendezVousRepository rendezVous, ConsultationRepository consultations) {
        this.utilisateurs = utilisateurs;
        this.suivi = suivi;
        this.rendezVous = rendezVous;
        this.consultations = consultations;
    }

    public void lirePatient(String patientId) {
        if (a("MEDECIN") ? !mesPatients().contains(patientId) : !a("PATIENT") || !moi().equals(patientId)) throw refus();
    }

    /** Numeros des patients du medecin connecte. Les autres services s'appuient sur cette liste. */
    public Set<String> mesPatients() {
        Set<String> patients = new TreeSet<>();
        rendezVous.findByDoctorId(moi()).stream()
                .filter(r -> r.getStatus() != StatusRendezVous.CANCELLED && r.getPatientId() != null)
                .forEach(r -> patients.add(r.getPatientId()));
        try {
            suivi.mesPatients("Bearer " + connexion().getToken().getTokenValue()).stream()
                    .filter(p -> p.id() != null).forEach(p -> patients.add(String.valueOf(p.id())));
        } catch (FeignException | IllegalStateException e) {
            // Sans ce service, le medecin garde les patients de son agenda
            log.warn("Patients associes indisponibles : {}", e.getClass().getSimpleName());
        }
        return patients;
    }

    /**
     * Agenda d'un professionnel : complet pour lui. Les autres, qui cherchent un horaire libre,
     * voient leurs propres rendez-vous et, pour le reste, seulement les creneaux occupes : ni patient, ni motif.
     */
    public List<RendezVous> agenda(String professionnelId, List<RendezVous> agenda) {
        String moi = moi();
        if (!a("PATIENT") && moi.equals(professionnelId)) return agenda;
        return agenda.stream()
                .filter(r -> r.getStatus() != StatusRendezVous.CANCELLED)
                .map(r -> a("PATIENT") && moi.equals(r.getPatientId()) ? r : creneauOccupe(r))
                .toList();
    }

    public void lire(String id) {
        RendezVous r = trouver(id);
        if (!participant(r) && !(a("MEDECIN") && mesPatients().contains(r.getPatientId()))) throw introuvable();
    }

    /** Reporter ou annuler : le patient ou son professionnel. */
    public void gerer(String id) {
        if (!participant(trouver(id))) throw introuvable();
    }

    /** On n'ecrit qu'en son propre nom : le patient comme patient, le medecin comme medecin d'un de ses patients. */
    public void ecrirePour(RendezVousRequest demande) {
        String nom = a("PATIENT") ? demande.getPatientId() : (demande.getDoctorId());
        if (!moi().equals(nom)) throw refus();
        if (a("MEDECIN")) lirePatient(demande.getPatientId());
    }

    public void lireConsultation(String id) {
        RendezVous r = duCompteRendu(id);
        if (!participant(r) && !(a("MEDECIN") && mesPatients().contains(r.getPatientId()))) throw consultationIntrouvable();
    }

    public void gererConsultation(String id) {
        if (!participant(duCompteRendu(id))) throw consultationIntrouvable();
    }

    private RendezVous duCompteRendu(String id) {
        Consultation c = consultations.findById(id).orElse(null);
        RendezVous r = c == null || c.getRendezVousId() == null ? null : rendezVous.findById(c.getRendezVousId()).orElse(null);
        if (r == null) throw consultationIntrouvable();
        return r;
    }

    private boolean participant(RendezVous r) {
        return moi().equals(a("PATIENT") ? r.getPatientId() : (r.getDoctorId()));
    }

    private RendezVous trouver(String id) { return rendezVous.findById(id).orElseThrow(Acces::introuvable); }

    private static RendezVous creneauOccupe(RendezVous r) {
        RendezVous c = new RendezVous();
        c.setDoctorId(r.getDoctorId());
        c.setHeureFin(r.getHeureFin());
        c.setDateRendezVous(r.getDateRendezVous());
        c.setHeureDebut(r.getHeureDebut());
        c.setStatus(r.getStatus());
        return c;
    }

    /** Refuse un compte suspendu, quel que soit son role. */
    public void compteActif() { moi(); }

    /** Numero SANTEA de la personne connectee, demande une seule fois a user-service par requete. */
    private String moi() {
        RequestAttributes requete = RequestContextHolder.getRequestAttributes();
        if (requete != null && requete.getAttribute(NUMERO, RequestAttributes.SCOPE_REQUEST) instanceof String connu) return connu;
        String numero = numeroActif();
        if (requete != null) requete.setAttribute(NUMERO, numero, RequestAttributes.SCOPE_REQUEST);
        return numero;
    }

    /** En cas de doute, l'acces est refuse. */
    private String numeroActif() {
        ProfilConnecte profil;
        try {
            profil = utilisateurs.moi("Bearer " + connexion().getToken().getTokenValue());
        } catch (FeignException.FeignClientException e) {
            throw new AccessDeniedException("Compte sans profil SANTEA");
        } catch (FeignException e) {
            log.error("Appel a user-service impossible : {}", e.getClass().getSimpleName());
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Service utilisateur indisponible, reessayez plus tard");
        }
        if (profil == null || profil.id() == null || !"ACTIF".equals(profil.statut())) throw new AccessDeniedException("Compte inactif");
        return String.valueOf(profil.id());
    }

    private static AccessDeniedException refus() { return new AccessDeniedException("Ces donnees appartiennent a un autre compte"); }

    private static RendezVousNotFoundException introuvable() { return new RendezVousNotFoundException("Rendez-vous introuvable"); }

    private static ConsultationNotFoundException consultationIntrouvable() { return new ConsultationNotFoundException("Consultation introuvable"); }

    private static JwtAuthenticationToken connexion() {
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        if (a instanceof JwtAuthenticationToken jeton) return jeton;
        throw new AccessDeniedException("Connexion requise");
    }

    private static boolean a(String role) {
        return connexion().getAuthorities().stream().anyMatch(x -> x.getAuthority().equals("ROLE_" + role));
    }
}
