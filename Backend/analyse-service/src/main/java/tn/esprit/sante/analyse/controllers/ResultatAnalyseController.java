package tn.esprit.sante.analyse.controllers;

import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import tn.esprit.sante.analyse.dto.ResultatAnalyseRequest;
import tn.esprit.sante.analyse.dto.ResultatAnalyseResponse;
import tn.esprit.sante.analyse.dto.ResultatAnalyseUpdateRequest;
import tn.esprit.sante.analyse.securite.Acces;
import tn.esprit.sante.analyse.services.ResultatAnalyseService;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/api/resultats-analyses")
@Tag(name = "Resultats d'analyses")
public class ResultatAnalyseController {

    private final ResultatAnalyseService service;
    private final Acces acces;

    public ResultatAnalyseController(ResultatAnalyseService service, Acces acces) {
        this.service = service;
        this.acces = acces;
    }

    @GetMapping
    public List<ResultatAnalyseResponse> lister(@RequestParam(required = false) Long userId,
                                                @RequestParam(required = false) Long analyseId) {
        acces.lireResultats(userId);
        return acces.visibles(service.lister(userId, analyseId));
    }

    @GetMapping("/{id}")
    public ResultatAnalyseResponse parId(@PathVariable Long id) {
        acces.lireResultats(service.patientDuResultat(id));
        return service.parId(id);
    }

    @PostMapping
    public ResponseEntity<ResultatAnalyseResponse> creer(@Valid @RequestBody ResultatAnalyseRequest req) {
        acces.gererPatient(req.userId());
        ResultatAnalyseResponse creee = service.creer(req);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(creee.id()).toUri();
        return ResponseEntity.created(location).body(creee);
    }

    @PutMapping("/{id}")
    public ResultatAnalyseResponse modifier(@PathVariable Long id,
                                            @Valid @RequestBody ResultatAnalyseUpdateRequest req) {
        acces.gererPatient(service.patientDuResultat(id));
        return service.modifier(id, req);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> supprimer(@PathVariable Long id) {
        acces.gererPatient(service.patientDuResultat(id));
        service.supprimer(id);
        return ResponseEntity.noContent().build();
    }
}
