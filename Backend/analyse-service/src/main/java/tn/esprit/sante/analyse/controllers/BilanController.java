package tn.esprit.sante.analyse.controllers;

import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.sante.analyse.clients.UserClient;
import tn.esprit.sante.analyse.entities.Bilan;
import tn.esprit.sante.analyse.services.BilanService;

import java.net.URI;
import java.util.List;

/** Bilans de l'utilisateur connecte, calcules de facon asynchrone. */
@RestController
@RequestMapping("/api/bilans")
@Tag(name = "Bilans (asynchrone)")
public class BilanController {

    private final BilanService service;
    private final UserClient userClient;

    public BilanController(BilanService service, UserClient userClient) {
        this.service = service;
        this.userClient = userClient;
    }

    /** 202 Accepted : la demande est en file, le resultat se lit ensuite avec GET /api/bilans/{id}. */
    @PostMapping
    public ResponseEntity<Bilan> demander() {
        Bilan bilan = service.demander(moi());
        return ResponseEntity.accepted().location(URI.create("/api/bilans/" + bilan.getId())).body(bilan);
    }

    @GetMapping
    public List<Bilan> lister() { return service.lister(moi()); }

    @GetMapping("/{id}")
    public Bilan parId(@PathVariable Long id) { return service.parId(id, moi()); }

    private Long moi() { return userClient.moi().id(); }
}
