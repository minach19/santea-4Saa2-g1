
package tn.esprit.sante.analyse.controllers;

import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.*;
import tn.esprit.sante.analyse.dto.ResultatAnalyseResponse;
import tn.esprit.sante.analyse.services.ResultatAnalyseService;

import java.util.List;

@RestController
@RequestMapping("/api/resultats")
@Tag(name = "Résultats des analyses")
@CrossOrigin(origins = "http://localhost:4200")
public class ResultatAnalyseController {

    private final ResultatAnalyseService service;

    public ResultatAnalyseController(ResultatAnalyseService service) {
        this.service = service;
    }

    // Récupérer les résultats d'un patient
    @GetMapping("/user/{userId}")
    public List<ResultatAnalyseResponse> listerParUtilisateur(
            @PathVariable Long userId) {

        return service.lister(userId, null);
    }
}
