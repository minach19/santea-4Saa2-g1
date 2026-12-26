package org.example.coaching.controller;

import lombok.RequiredArgsConstructor;
import org.example.coaching.dto.ProgrammeDetailResponse;
import org.example.coaching.service.MesProgrammesService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Espace patient, en lecture seule (role PATIENT, voir SecurityConfig) : ses programmes et leurs seances.
 * Aucun identifiant dans l'adresse : un patient ne peut pas demander les programmes d'un autre.
 */
@RestController
@RequestMapping("/api/coaching/mes-programmes")
@RequiredArgsConstructor
public class MesProgrammesController {

    private final MesProgrammesService mesProgrammesService;

    @GetMapping
    public List<ProgrammeDetailResponse> lister(@AuthenticationPrincipal Jwt jwt) {
        return mesProgrammesService.lister(jwt.getTokenValue());
    }
}
