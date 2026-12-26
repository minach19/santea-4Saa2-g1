package org.example.coaching.controller;

import lombok.RequiredArgsConstructor;
import org.example.coaching.dto.AjustementIntensiteResponse;
import org.example.coaching.dto.ChargeEntrainementResponse;
import org.example.coaching.dto.GenerationSeancesResponse;
import org.example.coaching.dto.StatistiquesProgrammeResponse;
import org.example.coaching.service.SuiviProgrammeService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Fonctions metier avancees d'un programme (roles COACH et ADMIN).
 * <ul>
 *   <li>POST /{id}/generer-seances : genere le planning (201 si des seances sont creees, 200 sinon) ;</li>
 *   <li>GET /{id}/statistiques : progression ;</li>
 *   <li>GET /{id}/charge : charge d'entrainement par semaine et alerte de surentrainement ;</li>
 *   <li>GET /{id}/ajustements : ajustements automatiques selon l'effort ressenti (RPE).</li>
 * </ul>
 * 400 regle metier non respectee, 404 programme inconnu.
 */
@RestController
@RequestMapping("/api/coaching/programmes")
@RequiredArgsConstructor
public class SuiviProgrammeController {

    private final SuiviProgrammeService suiviService;

    @PostMapping("/{id}/generer-seances")
    public ResponseEntity<GenerationSeancesResponse> genererSeances(@PathVariable Long id) {
        GenerationSeancesResponse resultat = suiviService.genererSeances(id);
        return ResponseEntity.status(resultat.seancesCreees() > 0 ? HttpStatus.CREATED : HttpStatus.OK).body(resultat);
    }

    @GetMapping("/{id}/statistiques")
    public StatistiquesProgrammeResponse statistiques(@PathVariable Long id) {
        return suiviService.statistiques(id);
    }

    @GetMapping("/{id}/charge")
    public ChargeEntrainementResponse charge(@PathVariable Long id) {
        return suiviService.charge(id);
    }

    @GetMapping("/{id}/ajustements")
    public List<AjustementIntensiteResponse> ajustements(@PathVariable Long id) {
        return suiviService.ajustements(id);
    }
}
