
package com.santea.appointment.client;

import com.santea.appointment.dto.UserVerificationResponse;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

@FeignClient(name = "user")
public interface UserClient {

    @GetMapping("/api/users/{id}/verification")
    UserVerificationResponse verifierUtilisateur(
            @PathVariable("id") String id
    );
}
