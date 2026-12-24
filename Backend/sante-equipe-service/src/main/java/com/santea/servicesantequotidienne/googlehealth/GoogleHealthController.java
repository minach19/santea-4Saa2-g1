package com.santea.servicesantequotidienne.googlehealth;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.util.UriComponentsBuilder;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/google-health")
public class GoogleHealthController {
    private static final Logger log = LoggerFactory.getLogger(GoogleHealthController.class);
    private final GoogleHealthService service;
    private final int dailyGoal;
    private final String frontendUrl;
    public GoogleHealthController(GoogleHealthService service, @Value("${app.google-health.daily-goal:10000}") int dailyGoal,
            @Value("${app.frontend-url:http://localhost:4201}") String frontendUrl) {
        this.service = service; this.dailyGoal = dailyGoal; this.frontendUrl = frontendUrl;
    }

    @GetMapping("/connect")
    public Map<String, String> connect(@AuthenticationPrincipal Jwt jwt, @RequestHeader("Authorization") String authorization) {
        patient(jwt);
        return Map.of("authorizationUrl", service.authorizationUrl(jwt, authorization));
    }

    @GetMapping("/callback")
    public ResponseEntity<Void> callback(@RequestParam(required = false) String code,
            @RequestParam(required = false) String state, @RequestParam(required = false) String error,
            @RequestParam(name = "error_description", required = false) String errorDescription) {
        String target;
        try { target = service.callback(code, state, error, errorDescription); }
        catch (ResponseStatusException e) {
            log.warn("Google Health callback rejected: status={}, reason={}", e.getStatusCode().value(), e.getReason());
            String result = e.getStatusCode() == HttpStatus.PRECONDITION_FAILED ? "unlinked" : "error";
            target = UriComponentsBuilder.fromUriString(frontendUrl + "/patient/health-tracking")
                    .queryParam("googleHealth", result)
                    .queryParam("googleHealthMessage", e.getReason() == null
                            ? "Connexion Google Health impossible."
                            : e.getReason())
                    .build().encode().toUriString();
        } catch (RuntimeException e) {
            log.error("Unexpected Google Health callback failure: type={}, message={}",
                    e.getClass().getSimpleName(), e.getMessage(), e);
            target = UriComponentsBuilder.fromUriString(frontendUrl + "/patient/health-tracking")
                    .queryParam("googleHealth", "error")
                    .queryParam("googleHealthMessage", "Le retour Google Health a échoué avant l'enregistrement de la connexion. Vérifiez les paramètres OAuth puis réessayez.")
                    .build().encode().toUriString();
        }
        return ResponseEntity.status(302).location(java.net.URI.create(target)).build();
    }

    @GetMapping("/status")
    public Map<String, Object> status(@AuthenticationPrincipal Jwt jwt, @RequestHeader("Authorization") String authorization) {
        Long id = service.patientId(patient(jwt), authorization);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("connected", service.connected(id)); result.put("lastSyncedAt", service.lastSyncedAt(id));
        result.put("dailyGoalSteps", dailyGoal); return result;
    }

    @PostMapping("/sync")
    public Map<String, Object> synchronize(@AuthenticationPrincipal Jwt jwt, @RequestHeader("Authorization") String authorization,
            @RequestParam(required = false) LocalDate startDate, @RequestParam(required = false) LocalDate endDate,
            @RequestParam(defaultValue = "Europe/Paris") String timeZone) {
        Long id = service.patientId(patient(jwt), authorization);
        ZoneId zone;
        try { zone = ZoneId.of(timeZone); } catch (Exception e) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Fuseau horaire invalide"); }
        LocalDate end = endDate == null ? LocalDate.now(zone) : endDate;
        LocalDate start = startDate == null ? end.minusDays(29) : startDate;
        List<Map<String,Object>> history = service.synchronize(id, start, end);
        return snapshot(history, end, id);
    }

    @GetMapping("/history")
    public Map<String, Object> history(@AuthenticationPrincipal Jwt jwt, @RequestHeader("Authorization") String authorization,
            @RequestParam(required = false) LocalDate startDate, @RequestParam(required = false) LocalDate endDate,
            @RequestParam(defaultValue = "Europe/Paris") String timeZone) {
        Long id = service.patientId(patient(jwt), authorization);
        ZoneId zone;
        try { zone = ZoneId.of(timeZone); } catch (Exception e) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Fuseau horaire invalide"); }
        LocalDate end = endDate == null ? LocalDate.now(zone) : endDate;
        LocalDate start = startDate == null ? end.minusDays(29) : startDate;
        List<Map<String,Object>> history = service.storedHistory(id, start, end);
        return snapshot(history, end, id);
    }

    private Map<String, Object> snapshot(List<Map<String,Object>> history, LocalDate today, Long patientId) {
        Map<String,Object> todayData = history.stream().filter(item -> today.toString().equals(item.get("date"))).findFirst().orElse(Map.of());
        Number steps = number(todayData.get("steps"));
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("history", history); result.put("totalStepsToday", steps); result.put("dailyGoalSteps", dailyGoal);
        result.put("progressPercent", steps == null || dailyGoal <= 0 ? null : Math.min(100, (steps.intValue() * 100) / dailyGoal));
        result.put("lastSyncedAt", service.lastSyncedAt(patientId)); result.put("noData", history.isEmpty());
        return result;
    }

    private static Number number(Object value) { return value instanceof Number n ? n : null; }

    @DeleteMapping("/disconnect")
    public ResponseEntity<Void> disconnect(@AuthenticationPrincipal Jwt jwt, @RequestHeader("Authorization") String authorization) {
        service.disconnect(service.patientId(patient(jwt), authorization)); return ResponseEntity.noContent().build();
    }

    private Jwt patient(Jwt jwt) {
        Map<String, Object> realm = jwt == null ? null : jwt.getClaimAsMap("realm_access");
        Object roles = realm == null ? null : realm.get("roles");
        if (!(roles instanceof Collection<?> collection) || !collection.contains("PATIENT"))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Réservé aux patients");
        return jwt;
    }
}
