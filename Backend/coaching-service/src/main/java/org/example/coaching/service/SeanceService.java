package org.example.coaching.service;

import lombok.RequiredArgsConstructor;
import org.example.coaching.dto.SeanceRequest;
import org.example.coaching.dto.SeanceResponse;
import org.example.coaching.dto.SeanceStatutRequest;
import org.example.coaching.entity.ProgrammeSportif;
import org.example.coaching.entity.Seance;
import org.example.coaching.entity.StatutSeance;
import org.example.coaching.exception.ProgrammeNotFoundException;
import org.example.coaching.exception.RegleMetierException;
import org.example.coaching.exception.SeanceNotFoundException;
import org.example.coaching.mapper.SeanceMapper;
import org.example.coaching.messaging.SeanceDeplacee;
import org.example.coaching.messaging.SeancesAjoutees;
import org.example.coaching.repository.ProgrammeRepository;
import org.example.coaching.repository.SeanceRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Operations metier sur les seances. Une seance appartient toujours a un programme existant
 * et doit etre prevue dans la periode de ce programme.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class SeanceService {

    private final SeanceRepository seanceRepository;
    private final ProgrammeRepository programmeRepository;
    private final AjustementRpeService ajustementRpeService;
    private final ApplicationEventPublisher eventPublisher;

    /** Cree une seance dans le programme indique ; 404 si ce programme n'existe pas. */
    public SeanceResponse creer(Long programmeId, SeanceRequest request) {
        ProgrammeSportif programme = programmeRepository.findById(programmeId)
                .orElseThrow(() -> new ProgrammeNotFoundException(programmeId));
        verifierPeriode(programme, request);
        Seance seance = SeanceMapper.toEntity(request);
        programme.addSeance(seance);
        Seance enregistree = seanceRepository.save(seance);
        if (estAVenir(enregistree)) {
            eventPublisher.publishEvent(new SeancesAjoutees(programme.getPatientId(), 1, enregistree.getDatePrevue()));
        }
        return SeanceMapper.toResponse(enregistree);
    }

    @Transactional(readOnly = true)
    public List<SeanceResponse> listerToutes() {
        return seanceRepository.findAll().stream()
                .map(SeanceMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public SeanceResponse trouverParId(Long id) {
        return SeanceMapper.toResponse(chercher(id));
    }

    /** Modifie la seance ; le programme de rattachement ne change pas. */
    public SeanceResponse modifier(Long id, SeanceRequest request) {
        Seance seance = chercher(id);
        verifierPeriode(seance.getProgramme(), request);
        LocalDateTime ancienneDate = seance.getDatePrevue();
        SeanceMapper.updateEntity(seance, request);
        Seance enregistree = seanceRepository.save(seance);
        if (estAVenir(enregistree) && !enregistree.getDatePrevue().isEqual(ancienneDate)) {
            eventPublisher.publishEvent(new SeanceDeplacee(
                    enregistree.getProgramme().getPatientId(), enregistree.getDatePrevue()));
        }
        return SeanceMapper.toResponse(enregistree);
    }

    /**
     * Change le statut (PLANIFIEE, REALISEE, ANNULEE). Pour une seance REALISEE, l'effort ressenti (RPE 1-10)
     * peut etre note : il peut declencher l'ajustement de l'intensite des seances a venir.
     * 400 si un RPE est donne pour une seance qui n'est pas realisee.
     */
    public SeanceResponse modifierStatut(Long id, SeanceStatutRequest request) {
        Seance seance = chercher(id);
        if (request.rpe() != null && request.statut() != StatutSeance.REALISEE) {
            throw new RegleMetierException("rpe (effort ressenti) ne peut etre note que pour une seance REALISEE");
        }
        seance.setStatut(request.statut());
        seance.setRpe(request.statut() == StatutSeance.REALISEE ? request.rpe() : null);
        Seance enregistree = seanceRepository.save(seance);
        if (enregistree.getRpe() != null) {
            ajustementRpeService.apresEvaluation(enregistree, LocalDateTime.now());
        }
        return SeanceMapper.toResponse(enregistree);
    }

    /** Supprime la seance en la retirant aussi de la liste de son programme. */
    public void supprimer(Long id) {
        Seance seance = chercher(id);
        seance.getProgramme().removeSeance(seance);
        seanceRepository.delete(seance);
    }

    /** Seules les seances encore a faire sont annoncees au patient. */
    private static boolean estAVenir(Seance seance) {
        return seance.getStatut() == StatutSeance.PLANIFIEE && seance.getDatePrevue().isAfter(LocalDateTime.now());
    }

    private Seance chercher(Long id) {
        return seanceRepository.findById(id)
                .orElseThrow(() -> new SeanceNotFoundException(id));
    }

    /** 400 si la seance est prevue avant le debut ou apres la fin du programme. */
    private void verifierPeriode(ProgrammeSportif programme, SeanceRequest request) {
        LocalDate jour = request.datePrevue().toLocalDate();
        if (!estDansLaPeriode(jour, programme.getDateDebut(), programme.getDateFin())) {
            throw new RegleMetierException("datePrevue (" + jour + ") doit etre comprise dans la periode du programme : du "
                    + programme.getDateDebut()
                    + (programme.getDateFin() != null ? " au " + programme.getDateFin() : " (sans date de fin)"));
        }
    }

    /** Vrai si jour est dans [debut, fin] ; fin absente = periode ouverte. */
    static boolean estDansLaPeriode(LocalDate jour, LocalDate debut, LocalDate fin) {
        return !jour.isBefore(debut) && (fin == null || !jour.isAfter(fin));
    }
}
