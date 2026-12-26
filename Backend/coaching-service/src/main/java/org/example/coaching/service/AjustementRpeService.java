package org.example.coaching.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.coaching.entity.AdaptationRegime;
import org.example.coaching.entity.AjustementIntensite;
import org.example.coaching.entity.IntensiteSeance;
import org.example.coaching.entity.ProgrammeSportif;
import org.example.coaching.entity.Seance;
import org.example.coaching.entity.SensAjustement;
import org.example.coaching.entity.StatutSeance;
import org.example.coaching.repository.AdaptationRegimeRepository;
import org.example.coaching.repository.AjustementIntensiteRepository;
import org.example.coaching.repository.SeanceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

/**
 * Ajuste l'intensite des seances a venir quand l'effort ressenti (RPE) des deux dernieres seances evaluees
 * est trop eleve ou trop faible (voir {@link RegleAjustementRpe}). Chaque ajustement est trace ;
 * le suivant ne prend en compte que les seances evaluees apres lui.
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class AjustementRpeService {

    private final SeanceRepository seanceRepository;
    private final AjustementIntensiteRepository ajustementRepository;
    private final AdaptationRegimeRepository adaptationRepository;

    /** Appele apres qu'une seance a ete marquee realisee avec un RPE. */
    public Optional<AjustementIntensite> apresEvaluation(Seance seanceEvaluee, LocalDateTime maintenant) {
        ProgrammeSportif programme = seanceEvaluee.getProgramme();
        Optional<AjustementIntensite> dernier = ajustementRepository.findFirstByProgrammeIdOrderByIdDesc(programme.getId());
        LocalDateTime borne = dernier.map(AjustementIntensite::getDateDerniereSeanceEvaluee).orElse(null);

        List<Seance> evaluees = programme.getSeances().stream()
                .filter(s -> s.getStatut() == StatutSeance.REALISEE && s.getRpe() != null)
                .filter(s -> borne == null || s.getDatePrevue().isAfter(borne))
                .sorted(Comparator.comparing(Seance::getDatePrevue))
                .toList();
        if (evaluees.size() < 2) {
            return Optional.empty();
        }
        Seance precedente = evaluees.get(evaluees.size() - 2);
        Seance derniere = evaluees.get(evaluees.size() - 1);
        Optional<SensAjustement> sens = RegleAjustementRpe.evaluer(precedente.getRpe(), derniere.getRpe());
        if (sens.isEmpty()) {
            return Optional.empty();
        }

        IntensiteSeance plafond = adaptationRepository.findByProgrammeId(programme.getId())
                .map(AdaptationRegime::getIntensiteConseillee)
                .orElse(IntensiteSeance.ELEVEE);
        List<Seance> modifiees = new ArrayList<>();
        for (Seance s : programme.getSeances()) {
            if (s.getStatut() != StatutSeance.PLANIFIEE || !s.getDatePrevue().isAfter(maintenant)) {
                continue;
            }
            IntensiteSeance nouvelle = RegleAjustementRpe.appliquer(s.getIntensite(), sens.get(), plafond);
            if (nouvelle != s.getIntensite()) {
                s.setIntensite(nouvelle);
                modifiees.add(s);
            }
        }
        if (modifiees.isEmpty()) {
            return Optional.empty();
        }
        seanceRepository.saveAll(modifiees);

        AjustementIntensite ajustement = new AjustementIntensite();
        ajustement.setProgramme(programme);
        ajustement.setDateAjustement(maintenant);
        ajustement.setSens(sens.get());
        ajustement.setRpePrecedent(precedente.getRpe());
        ajustement.setRpeDernier(derniere.getRpe());
        ajustement.setDateDerniereSeanceEvaluee(derniere.getDatePrevue());
        ajustement.setSeancesModifiees(modifiees.size());
        ajustement.setMotif(motif(sens.get(), precedente.getRpe(), derniere.getRpe(), modifiees.size(), plafond));
        AjustementIntensite enregistre = ajustementRepository.save(ajustement);
        log.info("Programme {} : intensite {} pour {} seance(s) a venir (RPE {} puis {})", programme.getId(),
                sens.get(), modifiees.size(), precedente.getRpe(), derniere.getRpe());
        return Optional.of(enregistre);
    }

    static String motif(SensAjustement sens, int rpePrecedent, int rpeDernier, int seances, IntensiteSeance plafond) {
        String nb = seances + " séance" + (seances > 1 ? "s" : "") + " à venir";
        if (sens == SensAjustement.BAISSE) {
            return "Intensité réduite d'un niveau pour " + nb + " : effort ressenti élevé (RPE " + rpePrecedent
                    + " puis " + rpeDernier + ") sur les deux dernières séances.";
        }
        return "Intensité augmentée d'un niveau pour " + nb + " : effort ressenti faible (RPE " + rpePrecedent
                + " puis " + rpeDernier + "), sans dépasser l'intensité " + PlanificateurSeances.libelle(plafond) + ".";
    }
}
