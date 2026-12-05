
package com.santea.appointment.client;

import com.santea.appointment.dto.UserVerification;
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
