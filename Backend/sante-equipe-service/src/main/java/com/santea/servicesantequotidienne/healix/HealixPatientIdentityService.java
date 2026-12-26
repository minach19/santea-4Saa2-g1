package com.santea.servicesantequotidienne.healix;

import com.santea.servicesantequotidienne.client.UserClient;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@Service
public class HealixPatientIdentityService {
    private final UserClient userClient;

    public HealixPatientIdentityService(UserClient userClient) {
        this.userClient = userClient;
    }

    public Long patientId(Jwt jwt, String authorization) {
        String email = jwt == null ? null : jwt.getClaimAsString("email");
        if (email == null || email.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                    "E-mail absent du jeton Keycloak.");
        }

        Map<String, Object> user = userClient.rechercherParEmail(email, authorization);
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,
                    "Profil patient introuvable.");
        }
        if (!"PATIENT".equals(String.valueOf(user.get("role")))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Cette fonctionnalité est réservée aux patients.");
        }
        Object id = user.get("id");
        if (!(id instanceof Number number)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,
                    "Profil patient introuvable.");
        }
        return number.longValue();
    }
}
