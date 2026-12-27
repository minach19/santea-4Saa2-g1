package com.santea.servicesantequotidienne.vigilance;

import com.santea.servicesantequotidienne.securite.Acces;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class VigilanceController {

    private final VigilanceService service;
    private final Acces acces;

    public VigilanceController(VigilanceService service, Acces acces) {
        this.service = service;
        this.acces = acces;
    }

    @GetMapping("/api/journees/user/{userId}/vigilance")
    public Vigilance vigilance(@PathVariable Long userId) {
        acces.lire(userId);
        return service.calculer(userId);
    }
}
