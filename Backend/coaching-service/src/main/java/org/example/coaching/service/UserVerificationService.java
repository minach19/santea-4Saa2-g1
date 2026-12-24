package org.example.coaching.service;

import feign.FeignException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.coaching.client.UserClient;
import org.example.coaching.dto.UserVerification;
import org.example.coaching.exception.UserServiceIndisponibleException;
import org.example.coaching.exception.UtilisateurInvalideException;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Verifie aupres de User Service que le patient et le coach existent, sont actifs et ont le bon role.
 * Si la verification est impossible, l'operation est refusee (503) : jamais d'acceptation par defaut.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class UserVerificationService {

    private static final String ROLE_PATIENT = "PATIENT";
    private static final String ROLE_COACH = "COACH";

    private final UserClient userClient;

    /**
     * Verifie les identifiants fournis ; null signifie "pas a verifier" (valeur inchangee lors d'un PUT).
     * Les deux erreurs sont renvoyees ensemble si les deux utilisateurs sont refuses.
     */
    public void verifier(Long patientId, Long coachId) {
        Map<String, String> erreurs = new LinkedHashMap<>();
        if (patientId != null) {
            controler("patientId", patientId, ROLE_PATIENT, erreurs);
        }
        if (coachId != null) {
            controler("coachId", coachId, ROLE_COACH, erreurs);
        }
        if (!erreurs.isEmpty()) {
            throw new UtilisateurInvalideException(erreurs);
        }
    }

    private void controler(String champ, Long id, String role, Map<String, String> erreurs) {
        UserVerification v = interroger(id, role);
        if (!v.existe()) {
            erreurs.put(champ, "aucun utilisateur avec l'id " + id);
        } else if (!role.equals(v.role()) || !v.roleValide()) {
            erreurs.put(champ, "l'utilisateur " + id + " n'a pas le role " + role);
        } else if (!v.actif()) {
            erreurs.put(champ, "le compte de l'utilisateur " + id + " n'est pas actif");
        }
    }

    private UserVerification interroger(Long id, String role) {
        UserVerification v;
        try {
            v = userClient.verifier(id, role);
        } catch (FeignException e) {
            // absent d'Eureka, connexion refusee, delai depasse, 4xx/5xx, JSON illisible
            log.warn("Verification impossible aupres de User Service (id={}, role={}) : {}", id, role, e.getMessage());
            throw new UserServiceIndisponibleException(e);
        }
        if (v == null || !id.equals(v.id()) || v.existe() == null || v.actif() == null || v.roleValide() == null) {
            log.warn("Reponse inexploitable de User Service (id={}, role={}) : {}", id, role, v);
            throw new UserServiceIndisponibleException(null);
        }
        return v;
    }
}
