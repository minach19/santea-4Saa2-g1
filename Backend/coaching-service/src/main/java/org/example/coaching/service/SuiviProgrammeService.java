package org.example.coaching.service;

import lombok.RequiredArgsConstructor;
import org.example.coaching.dto.AjustementIntensiteResponse;
import org.example.coaching.dto.ChargeEntrainementResponse;
import org.example.coaching.dto.GenerationSeancesResponse;
import org.example.coaching.dto.StatistiquesProgrammeResponse;
import org.example.coaching.entity.AjustementIntensite;
import org.example.coaching.entity.ProgrammeSportif;
import org.example.coaching.entity.Seance;
import org.example.coaching.entity.StatutProgramme;
import org.example.coaching.entity.StatutSeance;
import org.example.coaching.exception.ProgrammeNotFoundException;
import org.example.coaching.exception.RegleMetierException;
import org.example.coaching.mapper.SeanceMapper;
import org.example.coaching.messaging.SeancesAjoutees;
import org.example.coaching.repository.AdaptationRegimeRepository;
import org.example.coaching.repository.AjustementIntensiteRepository;
import org.example.coaching.repository.ProgrammeRepository;
import org.example.coaching.repository.SeanceRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Fonctions metier avancees d'un programme : generation automatique du planning, statistiques de progression,
 * charge d'entrainement et historique des ajustements selon le ressenti.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class SuiviProgrammeService {

    private final ProgrammeRepository programmeRepository;
    private final SeanceRepository seanceRepository;
    private final AdaptationRegimeRepository adaptationRepository;
    private final AjustementIntensiteRepository ajustementRepository;
    private final ApplicationEventPublisher eventPublisher;

    /**
     * Cree les seances du programme d'aujourd'hui (ou de sa date de debut) a sa fin.
     * 400 si le programme est termine ou annule, ou si sa periode est deja passee.
     */
    public GenerationSeancesResponse genererSeances(Long programmeId) {
        ProgrammeSportif programme = chercher(programmeId);
        if (programme.getStatut() == StatutProgramme.TERMINE || programme.getStatut() == StatutProgramme.ANNULE) {
            throw new RegleMetierException("Impossible de generer des seances pour un programme " + programme.getStatut());
        }
        LocalDate aujourdhui = LocalDate.now();
        LocalDate debut = programme.getDateDebut().isAfter(aujourdhui) ? programme.getDateDebut() : aujourdhui;
        LocalDate fin = CalculSuivi.fin(programme);
        if (debut.isAfter(fin)) {
            throw new RegleMetierException("La periode du programme est terminee (fin le " + fin + ")");
        }
        PlanificateurSeances.Parametres parametres = adaptationRepository.findByProgrammeId(programmeId)
                .map(PlanificateurSeances::depuisAdaptation)
                .orElseGet(() -> PlanificateurSeances.selonNiveau(programme.getNiveau(), programme.getObjectifSportif()));
        Set<LocalDate> occupes = programme.getSeances().stream()
                .filter(s -> s.getStatut() != StatutSeance.ANNULEE)
                .map(s -> s.getDatePrevue().toLocalDate())
                .collect(Collectors.toSet());

        PlanificateurSeances.Planning planning = PlanificateurSeances.planifier(debut, fin, parametres, occupes);
        List<Seance> creees = planning.seances().stream().map(p -> {
            Seance s = new Seance();
            s.setTitre(p.titre());
            s.setDescription(p.description());
            s.setDatePrevue(p.datePrevue());
            s.setDuree(p.duree());
            s.setIntensite(p.intensite());
            s.setStatut(StatutSeance.PLANIFIEE);
            programme.addSeance(s);
            return s;
        }).toList();
        List<Seance> enregistrees = seanceRepository.saveAll(creees);
        // Une seule notification pour tout le planning
        enregistrees.stream().map(Seance::getDatePrevue).min(Comparator.naturalOrder())
                .ifPresent(premiere -> eventPublisher.publishEvent(
                        new SeancesAjoutees(programme.getPatientId(), enregistrees.size(), premiere)));

        return new GenerationSeancesResponse(programmeId, enregistrees.size(), planning.joursDejaOccupes(),
                Math.min(PlanificateurSeances.MAX_PAR_SEMAINE, Math.max(1, parametres.seancesParSemaine())),
                parametres.intensite(), parametres.source(),
                enregistrees.stream().map(SeanceMapper::toResponse).toList());
    }

    @Transactional(readOnly = true)
    public StatistiquesProgrammeResponse statistiques(Long programmeId) {
        ProgrammeSportif programme = chercher(programmeId);
        return CalculSuivi.statistiques(programme, programme.getSeances(), LocalDateTime.now());
    }

    @Transactional(readOnly = true)
    public ChargeEntrainementResponse charge(Long programmeId) {
        ProgrammeSportif programme = chercher(programmeId);
        return CalculSuivi.charge(programme, programme.getSeances(), LocalDate.now());
    }

    @Transactional(readOnly = true)
    public List<AjustementIntensiteResponse> ajustements(Long programmeId) {
        chercher(programmeId);
        return ajustementRepository.findByProgrammeIdOrderByIdDesc(programmeId).stream()
                .map(SuiviProgrammeService::versReponse)
                .toList();
    }

    static AjustementIntensiteResponse versReponse(AjustementIntensite a) {
        return new AjustementIntensiteResponse(a.getId(), a.getDateAjustement(), a.getSens(), a.getRpePrecedent(),
                a.getRpeDernier(), a.getSeancesModifiees(), a.getMotif());
    }

    private ProgrammeSportif chercher(Long id) {
        return programmeRepository.findById(id).orElseThrow(() -> new ProgrammeNotFoundException(id));
    }
}
