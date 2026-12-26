package org.example.coaching.client;

import org.example.coaching.dto.ContactProfessionnel;
import org.example.coaching.dto.UserVerification;
import org.example.coaching.dto.UtilisateurConnecte;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;

/**
 * Communication synchrone Coaching -> User Service (OpenFeign).
 * "user" est le nom Eureka de User Service : son adresse est trouvee dynamiquement, jamais ecrite ici.
 */
@FeignClient(name = "user")
public interface UserClient {

    /** Un id inconnu donne une reponse 200 avec existe = false (pas un 404). */
    @GetMapping("/api/users/{id}/verification")
    UserVerification verifier(@PathVariable("id") Long id, @RequestParam("role") String role);

    /**
     * Contact d'un professionnel actif (nom, email, role), pour lui repondre par email.
     * Route interne de User Service, bloquee a la Gateway. 404 pour un patient ou un compte suspendu.
     */
    @GetMapping("/api/users/{id}/contact")
    ContactProfessionnel contact(@PathVariable("id") Long id);

    /** Utilisateur du jeton transmis : User Service en verifie la signature et l'expiration. */
    @GetMapping("/api/users/me")
    UtilisateurConnecte moi(@RequestHeader("Authorization") String autorisation);
}
