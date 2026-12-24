package tn.esprit.pharmacyservice.controller;

import org.springframework.web.bind.annotation.*;
import tn.esprit.pharmacyservice.exception.ResourceNotFoundException;
import java.util.Map;

@RestController
@RequestMapping("/mock/api/users")
public class MockUserController {

    @GetMapping("/{id}")
    public Map<String, Object> get(@PathVariable String id) {
        if (id.startsWith("pharm"))
            return Map.of("id", id, "nom", "Pharmacien Test", "role", "PHARMACIEN");
        if (id.startsWith("patient"))
            return Map.of("id", id, "nom", "Patient Test", "role", "PATIENT");
        throw new ResourceNotFoundException("Utilisateur introuvable : " + id);
    }
}