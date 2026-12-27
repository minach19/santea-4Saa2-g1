
package com.santea.appointment.client;

import com.santea.appointment.dto.ContactPatient;
import com.santea.appointment.dto.ProfilConnecte;
import com.santea.appointment.dto.UserVerificationResponse;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;

@FeignClient(name = "user")
public interface UserClient {

    @GetMapping("/api/users/me")
    ProfilConnecte moi(@RequestHeader("Authorization") String authorization);

    @GetMapping("/api/users/{id}/verification")
    UserVerificationResponse verifierUtilisateur(
            @PathVariable("id") String id
    );

    @GetMapping("/api/users/{id}")
    ContactPatient contact(
            @PathVariable("id") String id,
            @RequestHeader("Authorization") String authorization
    );
}
