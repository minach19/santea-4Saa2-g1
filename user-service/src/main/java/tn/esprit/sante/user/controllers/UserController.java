package tn.esprit.sante.user.controllers;

import tn.esprit.sante.user.dto.StatistiquesUsers;
import tn.esprit.sante.user.dto.StatutRequest;
import tn.esprit.sante.user.dto.UserRequest;
import tn.esprit.sante.user.dto.UserVerification;
import tn.esprit.sante.user.entities.Role;
import tn.esprit.sante.user.entities.User;
import tn.esprit.sante.user.services.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import tn.esprit.sante.user.entities.Permission;
import java.util.Map;
import java.util.Set;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;

@RestController
@RequestMapping("/api/users")
@Tag(name = "Users")
public class UserController {

    private final UserService service;

    public UserController(UserService service) {
        this.service = service;
    }

    @PostMapping
    @Operation(summary = "Creer un utilisateur (publie user.created)")
    public ResponseEntity<User> creer(@Valid @RequestBody UserRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.creer(req));
    }

    @GetMapping
    @Operation(summary = "Lister les utilisateurs, filtre optionnel par role (?role=PATIENT)")
    public List<User> lister(@RequestParam(required = false) Role role) {
        return service.lister(role);
    }

    @GetMapping("/{id}")
    public User parId(@PathVariable Long id) { return service.parId(id); }

    @GetMapping("/email/{email}")
    public User parEmail(@PathVariable String email) { return service.parEmail(email); }

    @GetMapping("/recherche")
    @Operation(summary = "Rechercher par nom ou prenom (?q=ben)")
    public List<User> rechercher(@RequestParam String q) { return service.rechercher(q); }

    @PutMapping("/{id}")
    public User modifier(@PathVariable Long id, @Valid @RequestBody UserRequest req) {
        return service.modifier(id, req);
    }

    @PatchMapping("/{id}/statut")
    @Operation(summary = "Suspendre / reactiver un compte (publie user.status.changed)")
    public User changerStatut(@PathVariable Long id, @Valid @RequestBody StatutRequest req) {
        return service.changerStatut(id, req.statut());
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Supprimer (verifie les rendez-vous via OpenFeign, publie user.deleted)")
    public ResponseEntity<Void> supprimer(@PathVariable Long id) {
        service.supprimer(id);
        return ResponseEntity.noContent().build();
    }

    // ---------- Endpoints consommes par les autres microservices (OpenFeign) ----------
    @GetMapping("/{id}/verification")
    @Operation(summary = "Pour les autres services : l'utilisateur existe-t-il, est-il actif, a-t-il le bon role ?")
    public UserVerification verifier(@PathVariable Long id, @RequestParam(required = false) Role role) {
        return service.verifier(id, role);
    }
    @GetMapping("/{id}/permissions")
    @Operation(summary = "Liste des permissions d'un utilisateur")
    public Set<Permission> permissions(@PathVariable Long id) {
        return service.parId(id).getPermissions();
    }
    @GetMapping("/me")
    @Operation(summary = "Mon profil : l'utilisateur connecte (email lu dans le token Keycloak)")
    public User moi(@AuthenticationPrincipal Jwt jwt) {
        return service.parEmail(jwt.getClaimAsString("email"));
    }

    @GetMapping("/{id}/permissions/{permission}")
    @Operation(summary = "Pour les autres services : l'utilisateur a-t-il cette permission ?")
    public Map<String, Object> aPermission(@PathVariable Long id, @PathVariable Permission permission) {
        return Map.of("id", id, "permission", permission, "autorise", service.aPermission(id, permission));
    }
    @GetMapping("/statistiques")
    @Operation(summary = "Back-office admin : nombre d'utilisateurs par role et par statut")
    public StatistiquesUsers statistiques() { return service.statistiques(); }
}
