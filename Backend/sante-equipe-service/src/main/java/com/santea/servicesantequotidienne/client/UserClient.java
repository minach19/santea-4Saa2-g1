
package com.santea.servicesantequotidienne.client;

import com.santea.servicesantequotidienne.dto.UserVerification;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestHeader;

import java.util.Map;

@FeignClient(name = "user")
public interface UserClient {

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
}
