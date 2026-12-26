package org.example.coaching.service;

import feign.FeignException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.coaching.client.UserClient;
import org.example.coaching.dto.ProgrammeDetailResponse;
import org.example.coaching.dto.UtilisateurConnecte;
import org.example.coaching.exception.UserServiceIndisponibleException;
import org.springframework.stereotype.Service;

import java.util.List;

/** Programmes du patient connecte : son identifiant vient de User Service, jamais de la requete. */
@Slf4j
@Service
@RequiredArgsConstructor
public class MesProgrammesService {

    private final UserClient userClient;
    private final ProgrammeService programmeService;

    public List<ProgrammeDetailResponse> lister(String jeton) {
        UtilisateurConnecte moi;
        try {
            moi = userClient.moi("Bearer " + jeton);
        } catch (FeignException e) {
            log.warn("Profil du patient illisible aupres de User Service (statut {})", e.status());
            throw new UserServiceIndisponibleException(e);
        }
        // Sans identifiant, la recherche porterait sur tous les patients : refus.
        if (moi == null || moi.id() == null) {
            throw new UserServiceIndisponibleException(null);
        }
        return programmeService.detailsDuPatient(moi.id());
    }
}
