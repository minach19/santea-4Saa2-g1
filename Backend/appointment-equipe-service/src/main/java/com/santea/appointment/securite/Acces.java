package com.santea.appointment.securite;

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

/**
 * Un rendez-vous n'est accessible qu'a son patient, a son professionnel et a l'administration.
 * Le role a deja ete verifie par {@link SecurityConfig}. Le rendez-vous d'un autre est repondu "introuvable",
 * comme un numero inconnu : la reponse ne dit pas s'il existe.
 */
@Component
public class Acces {

    private static final Logger log = LoggerFactory.getLogger(Acces.class);

    private static final String NUMERO = Acces.class.getName() + ".numero";

    private final UserClient utilisateurs;
    private final RendezVousRepository rendezVous;
    private final ConsultationRepository consultations;

    public Acces(UserClient utilisateurs, RendezVousRepository rendezVous, ConsultationRepository consultations) {
        this.utilisateurs = utilisateurs;
        this.rendezVous = rendezVous;
        this.consultations = consultations;
    }

    public void lirePatient(String patientId) {
        if (a("ADMIN")) return;
        if (!a("PATIENT") || !moi().equals(patientId)) throw refus();
    }

    public void lireProfessionnel(String professionnelId) {
        if (!a("ADMIN") && (a("PATIENT") || !moi().equals(professionnelId))) throw refus();
    }

    /**
     * Agenda d'un professionnel : complet pour lui et pour l'administration. Les autres, qui cherchent un horaire libre,
     * voient leurs propres rendez-vous et, pour le reste, seulement les creneaux occupes : ni patient, ni motif.
     */
    public List<RendezVous> agenda(String professionnelId, List<RendezVous> agenda) {
        if (a("ADMIN")) return agenda;
        String moi = moi();
        if (!a("PATIENT") && moi.equals(professionnelId)) return agenda;
        return agenda.stream()
                .filter(r -> r.getStatus() != StatusRendezVous.CANCELLED)
                .map(r -> a("PATIENT") && moi.equals(r.getPatientId()) ? r : creneauOccupe(r))
                .toList();
    }

    public void lire(String id) {
        gerer(id);
    }

    /** Reporter ou annuler : le patient ou son professionnel. */
    public void gerer(String id) {
        if (!a("ADMIN") && !participant(trouver(id))) throw introuvable();
    }

    /** On n'ecrit qu'en son propre nom : le patient comme patient, le professionnel comme professionnel. */
    public void ecrirePour(RendezVousRequest demande) {
        if (a("ADMIN")) return;
        String nom = a("PATIENT") ? demande.getPatientId() : (texte(demande.getDoctorId()) ? demande.getDoctorId() : demande.getNutritionistId());
        if (!moi().equals(nom)) throw refus();
    }

    public void lireConsultation(String id) {
        gererConsultation(id);
    }

    public void gererConsultation(String id) {
        if (a("ADMIN")) return;
        Consultation c = consultations.findById(id).orElse(null);
        RendezVous r = c == null || c.getRendezVousId() == null ? null : rendezVous.findById(c.getRendezVousId()).orElse(null);
        if (r == null || !participant(r)) throw new ConsultationNotFoundException("Consultation introuvable");
    }

    private boolean participant(RendezVous r) {
        return moi().equals(a("PATIENT") ? r.getPatientId() : (texte(r.getDoctorId()) ? r.getDoctorId() : r.getNutritionistId()));
    }

    private RendezVous trouver(String id) { return rendezVous.findById(id).orElseThrow(Acces::introuvable); }

    private static RendezVous creneauOccupe(RendezVous r) {
        RendezVous c = new RendezVous();
        c.setDoctorId(r.getDoctorId());
        c.setNutritionistId(r.getNutritionistId());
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

    private static boolean texte(String s) { return s != null && !s.isBlank(); }

    private static AccessDeniedException refus() { return new AccessDeniedException("Ces donnees appartiennent a un autre compte"); }

    private static RendezVousNotFoundException introuvable() { return new RendezVousNotFoundException("Rendez-vous introuvable"); }

    private static JwtAuthenticationToken connexion() {
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        if (a instanceof JwtAuthenticationToken jeton) return jeton;
        throw new AccessDeniedException("Connexion requise");
    }

    private static boolean a(String role) {
        return connexion().getAuthorities().stream().anyMatch(x -> x.getAuthority().equals("ROLE_" + role));
    }
}
