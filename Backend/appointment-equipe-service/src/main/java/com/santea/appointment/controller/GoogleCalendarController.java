package com.santea.appointment.controller;

import com.santea.appointment.googlecalendar.GoogleCalendarService;
import com.santea.appointment.service.RendezVousService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.Map;

@RestController
@RequestMapping("/api/rendezvous/google-calendar")
public class GoogleCalendarController {

    private final GoogleCalendarService googleCalendarService;
    private final RendezVousService rendezVousService;
    private final String frontendUrl;

    public GoogleCalendarController(
            GoogleCalendarService googleCalendarService,
            RendezVousService rendezVousService,
            @Value("${app.frontend-url:http://localhost:4201}") String frontendUrl
    ) {
        this.googleCalendarService = googleCalendarService;
        this.rendezVousService = rendezVousService;
        this.frontendUrl = frontendUrl;
    }

    @PostMapping("/synchronize")
    public Map<String, Integer> synchronizeAppointments(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(HttpHeaders.AUTHORIZATION) String authorization
    ) {
        Long patientId = googleCalendarService.patientId(jwt, authorization);
        int synchronizedCount = rendezVousService
                .synchroniserCalendrierGooglePatient(String.valueOf(patientId));
        return Map.of("synchronizedCount", synchronizedCount);
    }

    @GetMapping("/connect")
    public Map<String, String> connect(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(HttpHeaders.AUTHORIZATION) String authorization
    ) {
        return Map.of(
                "authorizationUrl",
                googleCalendarService.authorizationUrl(jwt, authorization)
        );
    }

    @GetMapping("/status")
    public Map<String, Boolean> status(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(HttpHeaders.AUTHORIZATION) String authorization
    ) {
        Long patientId = googleCalendarService.patientId(jwt, authorization);
        return Map.of(
                "connected",
                googleCalendarService.connected(patientId)
        );
    }

    @PostMapping("/disconnect")
    public Map<String, Object> disconnect(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(HttpHeaders.AUTHORIZATION) String authorization
    ) {
        Long patientId = googleCalendarService.patientId(jwt, authorization);
        boolean revoked = googleCalendarService.disconnect(patientId);
        return Map.of(
                "connected", false,
                "googleAccessRevoked", revoked
        );
    }

    @GetMapping("/callback")
    public ResponseEntity<Void> callback(
            @RequestParam(required = false) String code,
            @RequestParam(required = false) String state,
            @RequestParam(required = false) String error
    ) {
        String result;
        String message = null;
        try {
            result = googleCalendarService.callback(code, state, error);
        } catch (ResponseStatusException exception) {
            result = "error";
            message = exception.getReason();
        } catch (RuntimeException exception) {
            result = "error";
            message = "La connexion Google Calendar n'a pas pu être finalisée. Réessayez.";
        }

        UriComponentsBuilder redirect = UriComponentsBuilder
                .fromUriString(frontendUrl.replaceAll("/+$", ""))
                .path("/patient/appointments")
                .queryParam("googleCalendar", result);
        if (StringUtils.hasText(message)) {
            redirect.queryParam("googleCalendarMessage", message);
        }
        return ResponseEntity.status(HttpStatus.SEE_OTHER)
                .header(HttpHeaders.LOCATION, redirect.build().encode().toUriString())
                .build();
    }
}
