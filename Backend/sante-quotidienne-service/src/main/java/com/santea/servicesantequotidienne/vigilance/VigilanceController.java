package com.santea.servicesantequotidienne.vigilance;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class VigilanceController {

    private final VigilanceService service;

    public VigilanceController(VigilanceService service) { this.service = service; }

    @GetMapping("/api/journees/user/{userId}/vigilance")
    public Vigilance vigilance(@PathVariable Long userId) { return service.calculer(userId); }
}
