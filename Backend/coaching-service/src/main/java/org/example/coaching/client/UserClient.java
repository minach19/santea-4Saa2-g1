package org.example.coaching.client;

import org.example.coaching.dto.UserVerification;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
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
}
