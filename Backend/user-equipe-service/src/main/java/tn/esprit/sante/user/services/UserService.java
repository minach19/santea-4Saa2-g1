
package tn.esprit.sante.user.services;

import tn.esprit.sante.user.clients.AppointmentClient;
import tn.esprit.sante.user.clients.AvatarClient;
import tn.esprit.sante.user.clients.CountryClient;
import tn.esprit.sante.user.clients.EmailVerificationClient;
import tn.esprit.sante.user.dto.PaysResponse;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import tn.esprit.sante.user.dto.StatistiquesUsers;
import tn.esprit.sante.user.dto.UserRequest;
import tn.esprit.sante.user.dto.UserVerification;
import tn.esprit.sante.user.dto.ProfessionnelOption;
import tn.esprit.sante.user.entities.Role;
import tn.esprit.sante.user.entities.StatutCompte;
import tn.esprit.sante.user.entities.User;
import tn.esprit.sante.user.entities.Permission;
import tn.esprit.sante.user.exceptions.ConflictException;
import tn.esprit.sante.user.exceptions.ResourceNotFoundException;
import tn.esprit.sante.user.exceptions.ServiceIndisponibleException;
import tn.esprit.sante.user.messaging.UserEventPublisher;
import tn.esprit.sante.user.repositories.UserRepository;

import feign.FeignException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class UserService {

    private static final Logger log =
            LoggerFactory.getLogger(UserService.class);

    private static final Set<String> STATUTS_RDV_EN_COURS =
            Set.of("PENDING", "CONFIRMED");

    private final UserRepository userRepository;
    private final SequenceGeneratorService sequenceGenerator;
    private final UserEventPublisher publisher;
    private final AppointmentClient appointmentClient;
    private final EmailVerificationClient emailVerificationClient;
    private final AvatarClient avatarClient;
    private final CountryClient countryClient;
    private final ObjectMapper objectMapper;

    public UserService(
            UserRepository userRepository,
            SequenceGeneratorService sequenceGenerator,
            UserEventPublisher publisher,
            AppointmentClient appointmentClient,
            EmailVerificationClient emailVerificationClient,
            AvatarClient avatarClient,
            CountryClient countryClient,
            ObjectMapper objectMapper
    ) {
        this.emailVerificationClient = emailVerificationClient;
        this.avatarClient = avatarClient;
        this.countryClient = countryClient;
        this.objectMapper = objectMapper;
        this.userRepository = userRepository;
        this.sequenceGenerator = sequenceGenerator;
        this.publisher = publisher;
        this.appointmentClient = appointmentClient;
    }

    // ==========================================
    // CRUD
    // ==========================================

    public User creer(UserRequest req) {

        String email = req.email().trim().toLowerCase();

        if (userRepository.existsByEmail(email)) {
            throw new ConflictException("Email deja utilise : " + email);
        }

        if (emailJetable(email)) {
            throw new IllegalArgumentException("Email jetable refuse : " + email);
        }

        User u = new User();

        u.setId(sequenceGenerator.prochainId(
                SequenceGeneratorService.USERS_SEQUENCE
        ));

        remplir(u, req, email);

        u.setStatut(StatutCompte.ACTIF);
        u.setDateCreation(LocalDateTime.now());

        User sauve = userRepository.save(u);

        publisher.userCreated(sauve);

        return sauve;
    }

    public List<User> lister(Role role) {
        return role == null
                ? userRepository.findAll()
                : userRepository.findByRole(role);
    }

    public List<ProfessionnelOption> nutritionnistesActifs() {
        return professionnelsActifs(Role.NUTRITIONNISTE);
    }

    public List<ProfessionnelOption> medecinsActifs() {
        return professionnelsActifs(Role.MEDECIN);
    }

    private List<ProfessionnelOption> professionnelsActifs(Role role) {
        return userRepository.findByRoleAndStatutOrderByNomAscPrenomAsc(
                        role,
                        StatutCompte.ACTIF
                ).stream()
                .map(user -> new ProfessionnelOption(
                        user.getId(),
                        user.getNom(),
                        user.getPrenom()
                ))
                .toList();
    }

    public User parId(Long id) {

        return userRepository.findById(id)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Utilisateur introuvable : " + id
                        )
                );
    }

    public User parEmail(String email) {

        return userRepository.findByEmail(
                email.trim().toLowerCase()
        ).orElseThrow(() ->
                new ResourceNotFoundException(
                        "Aucun utilisateur avec l'email : " + email
                )
        );
    }

    public List<User> rechercher(String texte) {

        return userRepository
                .findByNomContainingIgnoreCaseOrPrenomContainingIgnoreCase(
                        texte, texte
                );
    }

    // ==========================================
    // ASSOCIATION PATIENT - NUTRITIONNISTE
    // ==========================================

    public User associerNutritionniste(
            Long patientId,
            Long nutritionnisteId
    ) {

        User patient = parId(patientId);
        User nutritionniste = parId(nutritionnisteId);

        if (patient.getRole() != Role.PATIENT) {
            throw new ConflictException(
                    "Cet utilisateur n'est pas un patient."
            );
        }

        if (nutritionniste.getRole() != Role.NUTRITIONNISTE) {
            throw new ConflictException(
                    "Cet utilisateur n'est pas un nutritionniste."
            );
        }

        if (nutritionniste.getStatut() != StatutCompte.ACTIF) {
            throw new ConflictException(
                    "Ce nutritionniste n'est pas actif."
            );
        }

        patient.setNutritionnisteId(nutritionnisteId);

        return userRepository.save(patient);
    }

    public List<User> patientsDuNutritionniste(Long nutritionnisteId) {

        User nutritionniste = parId(nutritionnisteId);

        if (nutritionniste.getRole() != Role.NUTRITIONNISTE) {
            throw new ConflictException(
                    "Cet utilisateur n'est pas un nutritionniste."
            );
        }

        return userRepository.findByRoleAndNutritionnisteId(
                Role.PATIENT,
                nutritionnisteId
        );
    }

    // ==========================================
    // ASSOCIATION PATIENT - MEDECIN
    // ==========================================

    public User associerMedecin(
            Long patientId,
            Long medecinId
    ) {

        User patient = parId(patientId);
        User medecin = parId(medecinId);

        if (patient.getRole() != Role.PATIENT) {
            throw new ConflictException(
                    "Cet utilisateur n'est pas un patient."
            );
        }

        if (medecin.getRole() != Role.MEDECIN) {
            throw new ConflictException(
                    "Cet utilisateur n'est pas un médecin."
            );
        }

        if (medecin.getStatut() != StatutCompte.ACTIF) {
            throw new ConflictException(
                    "Ce médecin n'est pas actif."
            );
        }

        patient.setMedecinId(medecinId);

        return userRepository.save(patient);
    }

    public List<User> patientsDuMedecin(Long medecinId) {

        User medecin = parId(medecinId);

        if (medecin.getRole() != Role.MEDECIN) {
            throw new ConflictException(
                    "Cet utilisateur n'est pas un médecin."
            );
        }

        return userRepository.findByRoleAndMedecinId(
                Role.PATIENT,
                medecinId
        );
    }

    // ==========================================
    // MODIFICATION
    // ==========================================

    public User modifier(Long id, UserRequest req) {

        User u = parId(id);

        String email = req.email().trim().toLowerCase();

        userRepository.findByEmail(email)
                .filter(autre -> !autre.getId().equals(id))
                .ifPresent(autre -> {
                    throw new ConflictException(
                            "Email deja utilise : " + email
                    );
                });

        remplir(u, req, email);

        return userRepository.save(u);
    }

    // ==========================================
    // CHANGEMENT DU STATUT
    // ==========================================

    public User changerStatut(Long id, StatutCompte statut) {

        User u = parId(id);

        if (u.getStatut() == statut) {
            return u;
        }

        u.setStatut(statut);

        User sauve = userRepository.save(u);

        publisher.userStatusChanged(sauve);

        return sauve;
    }

    // ==========================================
    // SUPPRESSION
    // ==========================================

    public void supprimer(Long id) {

        User u = parId(id);

        if (u.getRole() == Role.PATIENT
                || u.getRole() == Role.MEDECIN) {

            long enCours = rendezVousEnCours(u);

            if (enCours > 0) {
                throw new ConflictException(
                        "Suppression impossible : " + enCours
                                + " rendez-vous en cours. "
                                + "Suspendre le compte a la place."
                );
            }
        }

        userRepository.delete(u);

        publisher.userDeleted(u);
    }

    // ==========================================
    // VERIFICATION POUR LES AUTRES MICROSERVICES
    // ==========================================

    public UserVerification verifier(
            Long id,
            Role roleAttendu
    ) {

        return userRepository.findById(id)
                .map(u -> new UserVerification(
                        u.getId(),
                        true,
                        u.getStatut() == StatutCompte.ACTIF,
                        u.getRole(),
                        roleAttendu == null || u.getRole() == roleAttendu
                ))
                .orElse(
                        new UserVerification(
                                id, false, false, null, false
                        )
                );
    }

    // ==========================================
    // PERMISSIONS
    // ==========================================

    public boolean aPermission(
            Long id,
            Permission permission
    ) {

        User u = parId(id);

        return u.getStatut() == StatutCompte.ACTIF
                && u.getPermissions().contains(permission);
    }

    // ==========================================
    // STATISTIQUES
    // ==========================================

    public StatistiquesUsers statistiques() {

        Map<Role, Long> parRole = new EnumMap<>(Role.class);

        for (Role r : Role.values()) {
            parRole.put(r, userRepository.countByRole(r));
        }

        List<User> tous = userRepository.findAll();

        long actifs = tous.stream()
                .filter(u -> u.getStatut() == StatutCompte.ACTIF)
                .count();

        return new StatistiquesUsers(
                tous.size(),
                actifs,
                tous.size() - actifs,
                parRole
        );
    }

    // ==========================================
    // API EXTERNES
    // ==========================================

    public String avatar(Long id) {
        User u = parId(id);
        try {
            return avatarClient.initiales(u.getPrenom() + " " + u.getNom());
        } catch (FeignException e) {
            log.warn("DiceBear indisponible : {}", e.getMessage());
            throw new ServiceIndisponibleException("DiceBear indisponible. Reessayer plus tard.");
        }
    }

    public PaysResponse pays(Long id) {
        User u = parId(id);
        String telephone = u.getTelephone();
        if (telephone == null || telephone.isBlank()) {
            throw new IllegalArgumentException("Telephone vide pour l'utilisateur : " + id);
        }
        String numero = telephone.replaceAll("[^+0-9]", "");

        String indicatif = null;
        JsonNode trouve = null;
        for (JsonNode pays : chargerPays()) {
            String racine = pays.path("idd").path("root").asText();
            for (JsonNode suffixe : pays.path("idd").path("suffixes")) {
                String candidat = racine + suffixe.asText();
                // on garde l'indicatif le plus long qui correspond
                if (!candidat.isEmpty() && numero.startsWith(candidat)
                        && (indicatif == null || candidat.length() > indicatif.length())) {
                    indicatif = candidat;
                    trouve = pays;
                }
            }
        }
        if (trouve == null) {
            return new PaysResponse(id, telephone, null, "Inconnu", null);
        }
        String nom = trouve.path("translations").path("fra").path("common")
                .asText(trouve.path("name").path("common").asText());
        return new PaysResponse(id, telephone, indicatif, nom, trouve.path("flag").asText(null));
    }

    private JsonNode chargerPays() {
        try {
            return objectMapper.readTree(countryClient.tousLesPays());
        } catch (FeignException | JsonProcessingException e) {
            log.warn("Source des pays indisponible : {}", e.getMessage());
            throw new ServiceIndisponibleException("Service des pays indisponible. Reessayer plus tard.");
        }
    }

    /** Si Kickbox ne repond pas, on accepte l'email pour ne pas bloquer les inscriptions. */
    private boolean emailJetable(String email) {
        try {
            String domaine = email.substring(email.lastIndexOf('@') + 1);
            return Boolean.TRUE.equals(emailVerificationClient.verifier(domaine).get("disposable"));
        } catch (FeignException e) {
            log.warn("Kickbox indisponible : {}", e.getMessage());
            return false;
        }
    }

    // ==========================================
    // RENDEZ-VOUS EN COURS
    // ==========================================

    private long rendezVousEnCours(User u) {

        try {

            List<Map<String, Object>> rdvs =
                    (u.getRole() == Role.PATIENT)
                            ? appointmentClient.rendezVousDuPatient(u.getId())
                            : appointmentClient.rendezVousDuMedecin(u.getId());

            if (rdvs == null) {
                return 0;
            }

            return rdvs.stream()
                    .map(r -> String.valueOf(r.get("status")))
                    .filter(STATUTS_RDV_EN_COURS::contains)
                    .count();

        } catch (FeignException.NotFound e) {

            return 0;

        } catch (FeignException e) {

            log.warn(
                    "Appointment Service indisponible : {}",
                    e.getMessage()
            );

            throw new ServiceIndisponibleException(
                    "Appointment Service indisponible : "
                            + "impossible de verifier les rendez-vous. "
                            + "Reessayer plus tard."
            );
        }
    }

    // ==========================================
    // REMPLISSAGE DES INFORMATIONS UTILISATEUR
    // ==========================================

    private void remplir(
            User u,
            UserRequest req,
            String email
    ) {

        u.setNom(req.nom().trim());
        u.setPrenom(req.prenom().trim());
        u.setEmail(email);
        u.setTelephone(req.telephone());
        u.setDateNaissance(req.dateNaissance());
        u.setRole(req.role());
        u.setSpecialite(req.specialite());
    }
}
