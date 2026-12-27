
package tn.esprit.sante.user.controllers;

import tn.esprit.sante.user.config.Acces;
import tn.esprit.sante.user.entities.StatutCompte;
import tn.esprit.sante.user.exceptions.ConflictException;
import tn.esprit.sante.user.dto.PaysResponse;
import tn.esprit.sante.user.dto.StatistiquesUsers;
import tn.esprit.sante.user.dto.StatutRequest;
import tn.esprit.sante.user.dto.ProfessionnelOption;
import tn.esprit.sante.user.dto.UserRequest;
import tn.esprit.sante.user.dto.UserVerification;

import tn.esprit.sante.user.entities.Role;
import tn.esprit.sante.user.entities.User;
import tn.esprit.sante.user.entities.Permission;

import tn.esprit.sante.user.services.UserService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;

import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/users")
@Tag(name = "Users")
public class UserController {

    private final UserService service;
    private final Acces acces;

    public UserController(UserService service, Acces acces) {
        this.service = service;
        this.acces = acces;
    }

    // ==========================================
    // CREATION
    // ==========================================

    @PostMapping
    @Operation(summary = "Creer un utilisateur")
    public ResponseEntity<User> creer(
            @Valid @RequestBody UserRequest req
    ) {
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(service.creer(req));
    }

    // ==========================================
    // LISTE DES UTILISATEURS
    // ==========================================

    @GetMapping
    @Operation(summary = "Lister les utilisateurs par role")
    public List<User> lister(
            @RequestParam(required = false) Role role
    ) {
        acces.lireListe(role);
        return acces.liste(service.lister(role));
    }

    @GetMapping("/nutritionnistes")
    @Operation(summary = "Lister les nutritionnistes actifs")
    public List<ProfessionnelOption> nutritionnistes() {
        return service.nutritionnistesActifs();
    }

    @GetMapping("/medecins")
    @Operation(summary = "Lister les médecins actifs")
    public List<ProfessionnelOption> medecins() {
        return service.medecinsActifs();
    }

    // ==========================================
    // MON PROFIL
    // ==========================================

    @GetMapping("/me")
    @Operation(summary = "Profil de l'utilisateur connecte")
    public User moi(@AuthenticationPrincipal Jwt jwt) {

        return service.parEmail(jwt.getClaimAsString("email"));
    }

    // ==========================================
    // MES PATIENTS
    // MEDECIN OU NUTRITIONNISTE CONNECTE
    // ==========================================

    @GetMapping("/me/patients")
    @Operation(summary = "Lister les patients du professionnel connecte")
    public List<User> mesPatients(
            @AuthenticationPrincipal Jwt jwt
    ) {

        User professionnel = service.parEmail(
                jwt.getClaimAsString("email")
        );

        if (professionnel.getRole() == Role.NUTRITIONNISTE) {

            return service.patientsDuNutritionniste(
                    professionnel.getId()
            );
        }

        if (professionnel.getRole() == Role.MEDECIN) {

            return service.patientsDuMedecin(
                    professionnel.getId()
            );
        }

        throw new AccessDeniedException(
                "Seuls les médecins et nutritionnistes peuvent consulter leurs patients."
        );
    }

    // ==========================================
    // ASSOCIATION PATIENT - NUTRITIONNISTE
    // ADMIN UNIQUEMENT
    // ==========================================

    @PatchMapping("/{patientId}/nutritionniste/{nutritionnisteId}")
    @Operation(summary = "Associer un patient a un nutritionniste")
    public User associerNutritionniste(
            @PathVariable Long patientId,
            @PathVariable Long nutritionnisteId,
            @AuthenticationPrincipal Jwt jwt
    ) {

        verifierAdministrateur(jwt);

        return service.associerNutritionniste(
                patientId,
                nutritionnisteId
        );
    }

    // ==========================================
    // ASSOCIATION PATIENT - MEDECIN
    // ADMIN UNIQUEMENT
    // ==========================================

    @PatchMapping("/{patientId}/medecin/{medecinId}")
    @Operation(summary = "Associer un patient a un medecin")
    public User associerMedecin(
            @PathVariable Long patientId,
            @PathVariable Long medecinId,
            @AuthenticationPrincipal Jwt jwt
    ) {

        verifierAdministrateur(jwt);

        return service.associerMedecin(
                patientId,
                medecinId
        );
    }

    // ==========================================
    // VERIFICATION ADMINISTRATEUR
    // ==========================================

    private void verifierAdministrateur(Jwt jwt) {

        User utilisateur = service.parEmail(
                jwt.getClaimAsString("email")
        );

        boolean autorise = service.aPermission(
                utilisateur.getId(),
                Permission.GERER_UTILISATEURS
        );

        if (utilisateur.getRole() != Role.ADMIN || !autorise) {

            throw new AccessDeniedException(
                    "Acces reserve aux administrateurs."
            );
        }
    }

    // ==========================================
    // RECHERCHE
    // ==========================================

    @GetMapping("/recherche")
    @Operation(summary = "Rechercher par nom ou prenom")
    public List<User> rechercher(
            @RequestParam String q
    ) {
        acces.reserveAuPersonnel();
        return service.rechercher(q);
    }

    // ==========================================
    // UTILISATEUR PAR ID
    // ==========================================

    @GetMapping("/{id}")
    public User parId(@PathVariable Long id) {
        return acces.fiche(service.parId(id));
    }

    // ==========================================
    // UTILISATEUR PAR EMAIL
    // ==========================================

    @GetMapping("/email/{email}")
    public User parEmail(@PathVariable String email) {
        return acces.fiche(service.parEmail(email));
    }

    // ==========================================
    // MODIFICATION
    // ==========================================

    @PutMapping("/{id}")
    public User modifier(
            @PathVariable Long id,
            @Valid @RequestBody UserRequest req
    ) {
        return service.modifier(id, req);
    }

    // ==========================================
    // CHANGEMENT DU STATUT
    // ==========================================

    @PatchMapping("/{id}/statut")
    @Operation(summary = "Suspendre ou reactiver un compte")
    public User changerStatut(
            @PathVariable Long id,
            @Valid @RequestBody StatutRequest req,
            @AuthenticationPrincipal Jwt jwt
    ) {
        // Un compte suspendu ne peut plus rien faire, donc pas revenir : seul un autre administrateur peut le suspendre.
        if (req.statut() == StatutCompte.SUSPENDU && service.parId(id).getEmail().equalsIgnoreCase(jwt.getClaimAsString("email")))
            throw new ConflictException("Vous ne pouvez pas suspendre votre propre compte");
        return service.changerStatut(id, req.statut());
    }

    // ==========================================
    // SUPPRESSION
    // ==========================================

    @DeleteMapping("/{id}")
    @Operation(summary = "Supprimer un utilisateur")
    public ResponseEntity<Void> supprimer(
            @PathVariable Long id
    ) {

        service.supprimer(id);

        return ResponseEntity.noContent().build();
    }

    // ==========================================
    // VERIFICATION POUR LES MICROSERVICES
    // ==========================================

    @GetMapping("/{id}/verification")
    @Operation(summary = "Verifier un utilisateur")
    public UserVerification verifier(
            @PathVariable Long id,
            @RequestParam(required = false) Role role
    ) {
        return service.verifier(id, role);
    }

    // ==========================================
    // PERMISSIONS
    // ==========================================

    @GetMapping("/{id}/permissions")
    @Operation(summary = "Liste des permissions")
    public Set<Permission> permissions(
            @PathVariable Long id
    ) {
        return service.parId(id).getPermissions();
    }

    @GetMapping("/{id}/permissions/{permission}")
    @Operation(summary = "Verifier une permission")
    public Map<String, Object> aPermission(
            @PathVariable Long id,
            @PathVariable Permission permission
    ) {

        return Map.of(
                "id", id,
                "permission", permission,
                "autorise", service.aPermission(id, permission)
        );
    }

    // ==========================================
    // API EXTERNES
    // ==========================================

    @GetMapping(value = "/{id}/avatar", produces = "image/svg+xml")
    @Operation(summary = "Avatar automatique (API externe DiceBear)")
    public String avatar(@PathVariable Long id) {
        acces.fiche(service.parId(id));
        return service.avatar(id);
    }

    @GetMapping("/{id}/pays")
    @Operation(summary = "Pays d'après le téléphone (API externe REST Countries)")
    public PaysResponse pays(@PathVariable Long id) {
        acces.coordonnees(service.parId(id));
        return service.pays(id);
    }

    // ==========================================
    // STATISTIQUES
    // ==========================================

    @GetMapping("/statistiques")
    @Operation(summary = "Statistiques des utilisateurs")
    public StatistiquesUsers statistiques() {
        return service.statistiques();
    }
}
