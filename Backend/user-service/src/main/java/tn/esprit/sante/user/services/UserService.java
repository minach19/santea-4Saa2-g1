package tn.esprit.sante.user.services;

import tn.esprit.sante.user.clients.AppointmentClient;
import tn.esprit.sante.user.dto.StatistiquesUsers;
import tn.esprit.sante.user.dto.UserRequest;
import tn.esprit.sante.user.dto.UserVerification;
import tn.esprit.sante.user.entities.Role;
import tn.esprit.sante.user.entities.StatutCompte;
import tn.esprit.sante.user.entities.User;
import tn.esprit.sante.user.exceptions.ConflictException;
import tn.esprit.sante.user.exceptions.ResourceNotFoundException;
import tn.esprit.sante.user.exceptions.ServiceIndisponibleException;
import tn.esprit.sante.user.messaging.UserEventPublisher;
import tn.esprit.sante.user.repositories.UserRepository;
import feign.FeignException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import tn.esprit.sante.user.entities.Permission;
import java.time.LocalDateTime;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class UserService {

    private static final Logger log = LoggerFactory.getLogger(UserService.class);
    private static final Set<String> STATUTS_RDV_EN_COURS = Set.of("PENDING", "CONFIRMED");

    private final UserRepository userRepository;
    private final SequenceGeneratorService sequenceGenerator;
    private final UserEventPublisher publisher;
    private final AppointmentClient appointmentClient;

    public UserService(UserRepository userRepository, SequenceGeneratorService sequenceGenerator,
                       UserEventPublisher publisher, AppointmentClient appointmentClient) {
        this.userRepository = userRepository;
        this.sequenceGenerator = sequenceGenerator;
        this.publisher = publisher;
        this.appointmentClient = appointmentClient;
    }

    // ---------------- CRUD ----------------
    public User creer(UserRequest req) {
        String email = req.email().trim().toLowerCase();
        if (userRepository.existsByEmail(email)) {
            throw new ConflictException("Email deja utilise : " + email);
        }
        User u = new User();
        u.setId(sequenceGenerator.prochainId(SequenceGeneratorService.USERS_SEQUENCE));
        remplir(u, req, email);
        u.setStatut(StatutCompte.ACTIF);
        u.setDateCreation(LocalDateTime.now());
        User sauve = userRepository.save(u);
        publisher.userCreated(sauve);
        return sauve;
    }

    public List<User> lister(Role role) {
        return role == null ? userRepository.findAll() : userRepository.findByRole(role);
    }

    public User parId(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Utilisateur introuvable : " + id));
    }

    public User parEmail(String email) {
        return userRepository.findByEmail(email.trim().toLowerCase())
                .orElseThrow(() -> new ResourceNotFoundException("Aucun utilisateur avec l'email : " + email));
    }

    public List<User> rechercher(String texte) {
        return userRepository.findByNomContainingIgnoreCaseOrPrenomContainingIgnoreCase(texte, texte);
    }

    public User modifier(Long id, UserRequest req) {
        User u = parId(id);
        String email = req.email().trim().toLowerCase();
        userRepository.findByEmail(email)
                .filter(autre -> !autre.getId().equals(id))
                .ifPresent(autre -> { throw new ConflictException("Email deja utilise : " + email); });
        remplir(u, req, email);
        return userRepository.save(u);
    }

    /** Back-office admin : suspendre / reactiver un compte. */
    public User changerStatut(Long id, StatutCompte statut) {
        User u = parId(id);
        if (u.getStatut() == statut) return u;
        u.setStatut(statut);
        User sauve = userRepository.save(u);
        publisher.userStatusChanged(sauve);
        return sauve;
    }

    /**
     * Suppression : pour un patient ou un medecin, on demande d'abord a
     * Appointment Service (OpenFeign) s'il a des rendez-vous en cours.
     */
    public void supprimer(Long id) {
        User u = parId(id);
        if (u.getRole() == Role.PATIENT || u.getRole() == Role.MEDECIN) {
            long enCours = rendezVousEnCours(u);
            if (enCours > 0) {
                throw new ConflictException("Suppression impossible : " + enCours
                        + " rendez-vous en cours. Suspendre le compte a la place.");
            }
        }
        userRepository.delete(u);
        publisher.userDeleted(u);
    }

    // ---------------- Pour les autres microservices ----------------
    /** Verifie qu'un utilisateur existe, est actif et a le role attendu. */
    public UserVerification verifier(Long id, Role roleAttendu) {
        return userRepository.findById(id)
                .map(u -> new UserVerification(u.getId(), true,
                        u.getStatut() == StatutCompte.ACTIF, u.getRole(),
                        roleAttendu == null || u.getRole() == roleAttendu))
                .orElse(new UserVerification(id, false, false, null, false));
    }
    /** Un autre service demande : cet utilisateur a-t-il le droit de faire X ? */
    public boolean aPermission(Long id, Permission permission) {
        User u = parId(id);
        return u.getStatut() == StatutCompte.ACTIF
                && u.getPermissions().contains(permission);
    }
    public StatistiquesUsers statistiques() {
        Map<Role, Long> parRole = new EnumMap<>(Role.class);
        for (Role r : Role.values()) parRole.put(r, userRepository.countByRole(r));
        List<User> tous = userRepository.findAll();
        long actifs = tous.stream().filter(u -> u.getStatut() == StatutCompte.ACTIF).count();
        return new StatistiquesUsers(tous.size(), actifs, tous.size() - actifs, parRole);
    }

    // ---------------- interne ----------------
    private long rendezVousEnCours(User u) {
        try {
            List<Map<String, Object>> rdvs = (u.getRole() == Role.PATIENT)
                    ? appointmentClient.rendezVousDuPatient(u.getId())
                    : appointmentClient.rendezVousDuMedecin(u.getId());
            if (rdvs == null) return 0;
            return rdvs.stream()
                    .map(r -> String.valueOf(r.get("status")))
                    .filter(STATUTS_RDV_EN_COURS::contains)
                    .count();
        } catch (FeignException.NotFound e) {
            return 0;   // aucun rendez-vous pour cet utilisateur
        } catch (FeignException e) {
            log.warn("Appointment Service indisponible : {}", e.getMessage());
            throw new ServiceIndisponibleException(
                    "Appointment Service indisponible : impossible de verifier les rendez-vous. Reessayer plus tard.");
        }
    }

    private void remplir(User u, UserRequest req, String email) {
        u.setNom(req.nom().trim());
        u.setPrenom(req.prenom().trim());
        u.setEmail(email);
        u.setTelephone(req.telephone());
        u.setDateNaissance(req.dateNaissance());
        u.setRole(req.role());
        u.setSpecialite(req.specialite());
    }
}
