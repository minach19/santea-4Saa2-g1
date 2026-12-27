
package com.santea.appointment.client;

import com.santea.appointment.dto.ContactPatient;
import com.santea.appointment.dto.ProfilConnecte;
import com.santea.appointment.dto.UserVerification;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestHeader;

import java.util.Map;

@FeignClient(name = "user")
public interface UserClient {

    @GetMapping("/api/users/me")
    ProfilConnecte moi(@RequestHeader("Authorization") String authorization);

    @GetMapping("/api/users/{id}/verification")
    UserVerification verifierUtilisateur(
            @PathVariable("id") Long id,
            @RequestParam("role") String role
    );

    @GetMapping("/api/users/email/{email}")
    Map<String, Object> rechercherParEmail(
            @PathVariable("email") String email,
            @RequestHeader("Authorization") String authorization
    );

    @GetMapping("/api/users/{id}")
    ContactPatient contact(
            @PathVariable("id") String id,
            @RequestHeader("Authorization") String authorization
    );
}
