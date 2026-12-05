
package com.santea.servicesantequotidienne.client;

import com.santea.servicesantequotidienne.dto.UserVerification;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;

@FeignClient(name = "user")
public interface UserClient {

    @GetMapping("/api/users/{id}/verification")
    UserVerification verifierUtilisateur(
            @PathVariable("id") Long id,
            @RequestParam("role") String role
    );
}
