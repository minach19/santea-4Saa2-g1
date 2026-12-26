package org.example.coaching.service;

import org.example.coaching.dto.ObjectifSportifResponse;
import org.example.coaching.entity.StatutProgramme;
import lombok.RequiredArgsConstructor;
import org.example.coaching.dto.ProgrammeDetailResponse;
import org.example.coaching.dto.ProgrammeRequest;
import org.example.coaching.dto.ProgrammeResponse;
import org.example.coaching.entity.ProgrammeSportif;
import org.example.coaching.entity.Seance;
import org.example.coaching.exception.ProgrammeNotFoundException;
import org.example.coaching.exception.RegleMetierException;
import org.example.coaching.mapper.ProgrammeMapper;
import org.example.coaching.messaging.ProgrammeCree;
import org.example.coaching.messaging.ProgrammeModifie;
import org.example.coaching.repository.ProgrammeRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;
import java.util.Objects;

/**
 * Operations metier sur les programmes sportifs.
 * creer et modifier n'ont pas de @Transactional : l'appel a User Service se fait hors transaction,
 * pour ne pas garder une connexion MySQL occupee pendant l'attente de la reponse.
 */
@Service
@RequiredArgsConstructor
public class ProgrammeService {

    private final ProgrammeRepository programmeRepository;
    private final UserVerificationService userVerificationService;
    private final TransactionTemplate transactionTemplate;
    private final ApplicationEventPublisher eventPublisher;

    /**
     * Verifie le patient et le coach aupres de User Service, puis enregistre.
     * Le signal ProgrammeCree n'est traite (RabbitMQ) qu'apres validation de cette transaction.
     */
    public ProgrammeResponse creer(ProgrammeRequest request) {
        userVerificationService.verifier(request.patientId(), request.coachId());
        return transactionTemplate.execute(statut -> enregistrer(request));
    }

    /** Tous les programmes, ou seulement ceux d'un patient si patientId est fourni. */
    @Transactional(readOnly = true)
    public List<ProgrammeResponse> lister(Long patientId) {
        List<ProgrammeSportif> programmes = (patientId == null)
                ? programmeRepository.findAll()
                : programmeRepository.findByPatientIdOrderByDateDebutDesc(patientId);
        return programmes.stream()
                .map(ProgrammeMapper::toResponse)
                .toList();
    }

    /** Objectifs des programmes en preparation ou en cours du patient (lus par Nutrition). */
    @Transactional(readOnly = true)
    public List<ObjectifSportifResponse> objectifsDuPatient(Long patientId) {
        return programmeRepository.findByPatientIdOrderByDateDebutDesc(patientId).stream()
                .filter(p -> p.getStatut() == StatutProgramme.EN_PREPARATION || p.getStatut() == StatutProgramme.EN_COURS)
                .map(p -> new ObjectifSportifResponse(p.getId(), p.getTitre(), p.getObjectifSportif(), p.getNiveau(),
                        p.getStatut(), p.getDateDebut(), p.getDateFin(), p.getDureeSemaines()))
                .toList();
    }

    /** Programmes d'un patient avec leurs seances, du plus recent au plus ancien (espace patient). */
    @Transactional(readOnly = true)
    public List<ProgrammeDetailResponse> detailsDuPatient(Long patientId) {
        return programmeRepository.findByPatientIdOrderByDateDebutDesc(patientId).stream()
                .map(ProgrammeMapper::toDetailResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public ProgrammeResponse trouverParId(Long id) {
        return ProgrammeMapper.toResponse(chercher(id));
    }

    /** Programme avec toutes ses seances. */
    @Transactional(readOnly = true)
    public ProgrammeDetailResponse details(Long id) {
        return ProgrammeMapper.toDetailResponse(chercher(id));
    }

    /**
     * Modifie le programme. User Service n'est interroge que pour patientId ou coachId s'ils changent.
     * Refuse (400) une nouvelle periode qui laisserait des seances existantes en dehors de [dateDebut, dateFin].
     */
    public ProgrammeResponse modifier(Long id, ProgrammeRequest request) {
        ProgrammeSportif actuel = chercher(id);
        userVerificationService.verifier(
                siModifie(request.patientId(), actuel.getPatientId()),
                siModifie(request.coachId(), actuel.getCoachId()));
        return transactionTemplate.execute(statut -> appliquer(id, request));
    }

    /** Supprime le programme ; ses seances sont supprimees aussi (cascade + orphanRemoval). */
    @Transactional
    public void supprimer(Long id) {
        programmeRepository.delete(chercher(id));
    }

    private ProgrammeResponse enregistrer(ProgrammeRequest request) {
        ProgrammeSportif programme = programmeRepository.save(ProgrammeMapper.toEntity(request));
        eventPublisher.publishEvent(new ProgrammeCree(
                programme.getId(), programme.getPatientId(), programme.getCoachId()));
        return ProgrammeMapper.toResponse(programme);
    }

    private ProgrammeResponse appliquer(Long id, ProgrammeRequest request) {
        ProgrammeSportif programme = chercher(id);
        for (Seance seance : programme.getSeances()) {
            if (!SeanceService.estDansLaPeriode(seance.getDatePrevue().toLocalDate(),
                    request.dateDebut(), request.dateFin())) {
                throw new RegleMetierException("La nouvelle periode du programme exclut la seance "
                        + seance.getId() + " prevue le " + seance.getDatePrevue().toLocalDate()
                        + " : deplacez ou supprimez cette seance d'abord");
            }
        }
        ProgrammeMapper.updateEntity(programme, request);
        ProgrammeSportif enregistre = programmeRepository.save(programme);
        // Signal interne : apres validation, le programme est readapte au regime du patient (Nutrition)
        eventPublisher.publishEvent(new ProgrammeModifie(
                enregistre.getId(), enregistre.getPatientId(), enregistre.getCoachId()));
        return ProgrammeMapper.toResponse(enregistre);
    }

    /** Nouvelle valeur si elle differe de l'ancienne, null sinon (rien a verifier). */
    private static Long siModifie(Long nouveau, Long ancien) {
        return Objects.equals(nouveau, ancien) ? null : nouveau;
    }

    private ProgrammeSportif chercher(Long id) {
        return programmeRepository.findById(id)
                .orElseThrow(() -> new ProgrammeNotFoundException(id));
    }
}
