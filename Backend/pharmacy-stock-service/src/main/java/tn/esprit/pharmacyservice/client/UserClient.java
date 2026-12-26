package tn.esprit.pharmacyservice.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import tn.esprit.pharmacyservice.dto.UserDto;

// Resolution par Eureka (lb://user) : plus d'adresse fixe, le load balancer choisit une instance
@FeignClient(name = "user")
public interface UserClient {
    @GetMapping("/api/users/me")
    UserDto getUser(@RequestHeader("Authorization") String authorization);
}
