package org.example.coaching.service;

import feign.FeignException;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.example.coaching.client.NutritionClient;
import org.example.coaching.dto.AdaptationRegimeResponse;
import org.example.coaching.dto.PlanNutritionnelResponse;
import org.example.coaching.entity.AdaptationRegime;
import org.example.coaching.entity.ProgrammeSportif;
import org.example.coaching.entity.StatutProgramme;
import org.example.coaching.exception.NutritionServiceIndisponibleException;
import org.example.coaching.exception.ProgrammeNotFoundException;
import org.example.coaching.messaging.ProgrammeCree;
import org.example.coaching.messaging.ProgrammeModifie;
import org.example.coaching.repository.AdaptationRegimeRepository;
import org.example.coaching.repository.ProgrammeRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Communication Coaching <-> Nutrition demandee : Coaching prend le regime alimentaire du patient
 * dans Nutrition (OpenFeign), adapte le programme sportif selon l'objectif nutritionnel
 * (RegleAdaptation), puis repond par email au nutritionniste.
 * <ul>
 *   <li>Nutrition notifie (NutritionPlanCreated / NutritionPlanUpdated) : tous les programmes en
 *       preparation ou en cours du patient sont adaptes au plan recu.</li>
 *   <li>Le coach cree ou modifie un programme : il est adapte au plan actuel du patient, s'il en a un.</li>
 * </ul>
 * Les seances du coach ne sont jamais modifiees : l'adaptation est enregistree a cote du programme.
 */
@Slf4j
@Service
public class AdaptationRegimeService {

    /** Ce qui declenche l'adaptation ; le libelle apparait dans l'email. */
    public enum Origine {
        PLAN_CREE("nouveau plan nutritionnel"),
        PLAN_MODIFIE("plan nutritionnel modifie"),
        PROGRAMME_CREE("nouveau programme sportif"),
        PROGRAMME_MODIFIE("programme sportif modifie");

        private final String libelle;

        Origine(String libelle) {
            this.libelle = libelle;
        }

        public String libelle() {
            return libelle;
        }
    }

    private static final Set<StatutProgramme> PROGRAMMES_ACTIFS =
            Set.of(StatutProgramme.EN_PREPARATION, StatutProgramme.EN_COURS);
    private static final Set<String> PLANS_INACTIFS = Set.of("TERMINE", "ANNULE");

    private final ProgrammeRepository programmeRepository;
    private final AdaptationRegimeRepository adaptationRepository;
    private final NutritionClient nutritionClient;
    private final EmailRegimeService emailService;
    private final TransactionTemplate nouvelleTransaction;
    /** Programme cree ou modifie : l'appel a Nutrition et l'email ne retardent pas la reponse au coach. */
    private final ExecutorService arrierePlan = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "adaptation-regime");
        t.setDaemon(true);
        return t;
    });

    public AdaptationRegimeService(ProgrammeRepository programmeRepository,
                                   AdaptationRegimeRepository adaptationRepository,
                                   NutritionClient nutritionClient,
                                   EmailRegimeService emailService,
                                   PlatformTransactionManager transactionManager) {
        this.programmeRepository = programmeRepository;
        this.adaptationRepository = adaptationRepository;
        this.nutritionClient = nutritionClient;
        this.emailService = emailService;
        this.nouvelleTransaction = new TransactionTemplate(transactionManager);
        // Appele aussi apres la validation d'une autre transaction : toujours une transaction neuve
        this.nouvelleTransaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    @PreDestroy
    void arreter() {
        arrierePlan.shutdown();
    }

    // ---------------------------------------------------------------- Nutrition -> Coaching

    /**
     * Plan cree ou modifie dans Nutrition (evenement RabbitMQ) : adapte les programmes actifs du patient
     * et repond par email au nutritionniste.
     * @return nombre de programmes adaptes
     * @throws NutritionServiceIndisponibleException Nutrition injoignable : le message part dans la DLQ
     */
    public int adapterAuPlan(long planId, long patientId, Origine origine) {
        PlanNutritionnelResponse plan = lirePlan(planId);
        if (plan == null || !Objects.equals(plan.patientId(), patientId)) {
            log.warn("Plan {} introuvable ou d'un autre patient que {} : rien a adapter", planId, patientId);
            return 0;
        }
        if (plan.statut() != null && PLANS_INACTIFS.contains(plan.statut())) {
            log.info("Plan {} {} : programme non adapte", planId, plan.statut());
            return 0;
        }
        List<Long> programmes = Optional.ofNullable(nouvelleTransaction.execute(s ->
                programmeRepository.findByPatientIdOrderByDateDebutDesc(patientId).stream()
                        .filter(p -> PROGRAMMES_ACTIFS.contains(p.getStatut()))
                        .map(ProgrammeSportif::getId)
                        .toList())).orElse(List.of());
        appliquer(plan, programmes, origine);
        return programmes.size();
    }

    // ---------------------------------------------------------------- Coaching -> Nutrition

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void programmeCree(ProgrammeCree programme) {
        enArrierePlan(programme.programmeId(), programme.patientId(), Origine.PROGRAMME_CREE);
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void programmeModifie(ProgrammeModifie programme) {
        enArrierePlan(programme.programmeId(), programme.patientId(), Origine.PROGRAMME_MODIFIE);
    }

    private void enArrierePlan(Long programmeId, Long patientId, Origine origine) {
        arrierePlan.execute(() -> adapterAvecNouvellesTentatives(programmeId, patientId, origine));
    }

    /**
     * Attente avant chaque tentative (ms). Le premier appel a Nutrition apres le demarrage de Coaching
     * peut depasser les delais OpenFeign (resolution Eureka, premiere connexion) : il est retente.
     */
    long[] attentesMs = {0, 2_000, 5_000};

    /** Adapte le programme ; si Nutrition ne repond pas, retente avant d'abandonner (le programme reste enregistre). */
    void adapterAvecNouvellesTentatives(Long programmeId, Long patientId, Origine origine) {
        for (int essai = 1; essai <= attentesMs.length; essai++) {
            try {
                if (attentesMs[essai - 1] > 0) {
                    Thread.sleep(attentesMs[essai - 1]);
                }
                adapterProgramme(programmeId, patientId, origine);
                return;
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return;
            } catch (NutritionServiceIndisponibleException e) {
                log.warn("Nutrition ne repond pas pour le programme {} (essai {}/{}) : {}", programmeId, essai,
                        attentesMs.length, e.getMessage());
            } catch (RuntimeException e) {
                // Erreur non passagere : l'adaptation sera refaite au prochain plan ou changement
                log.warn("Adaptation du programme {} au regime impossible : {}", programmeId, e.getMessage());
                return;
            }
        }
        log.warn("Adaptation du programme {} abandonnee apres {} essais : elle sera refaite au prochain plan ou "
                + "changement du programme", programmeId, attentesMs.length);
    }

    /** Adapte un programme au plan actuel du patient (le plus recent ACTIF, sinon le plus recent en brouillon). */
    void adapterProgramme(Long programmeId, Long patientId, Origine origine) {
        Optional<PlanNutritionnelResponse> plan = planActuel(patientId);
        if (plan.isEmpty()) {
            log.info("Patient {} sans plan nutritionnel actif : programme {} non adapte", patientId, programmeId);
            return;
        }
        appliquer(plan.get(), List.of(programmeId), origine);
    }

    Optional<PlanNutritionnelResponse> planActuel(Long patientId) {
        List<PlanNutritionnelResponse> plans;
        try {
            plans = nutritionClient.plansDuPatient(patientId, null);
        } catch (FeignException e) {
            throw new NutritionServiceIndisponibleException(e);
        }
        if (plans == null) {
            return Optional.empty();
        }
        Comparator<PlanNutritionnelResponse> plusRecent = Comparator.comparing(PlanNutritionnelResponse::dateDebut,
                Comparator.nullsFirst(Comparator.naturalOrder())).thenComparing(PlanNutritionnelResponse::id,
                Comparator.nullsFirst(Comparator.naturalOrder()));
        List<PlanNutritionnelResponse> valides = plans.stream()
                .filter(p -> p != null && Objects.equals(p.patientId(), patientId))
                .toList();
        return valides.stream().filter(p -> "ACTIF".equals(p.statut())).max(plusRecent)
                .or(() -> valides.stream().filter(p -> "BROUILLON".equals(p.statut())).max(plusRecent))
                .map(p -> p.repas() == null ? lirePlan(p.id()) : p);
    }

    // ---------------------------------------------------------------- lecture (espace coach)

    public Optional<AdaptationRegimeResponse> pourProgramme(Long programmeId) {
        return nouvelleTransaction.execute(s -> {
            if (!programmeRepository.existsById(programmeId)) {
                throw new ProgrammeNotFoundException(programmeId);
            }
            return adaptationRepository.findByProgrammeId(programmeId).map(AdaptationRegimeResponse::de);
        });
    }

    // ---------------------------------------------------------------- coeur

    private void appliquer(PlanNutritionnelResponse plan, List<Long> programmeIds, Origine origine) {
        RegleAdaptation.Adaptation adaptation = RegleAdaptation.appliquer(plan);
        List<EmailRegimeService.LigneProgramme> lignes = Optional.ofNullable(nouvelleTransaction.execute(s ->
                programmeIds.stream()
                        .map(id -> programmeRepository.findById(id).orElse(null))
                        .filter(Objects::nonNull)
                        .map(p -> enregistrer(p, plan, adaptation, origine))
                        .toList())).orElse(List.of());
        log.info("Programme(s) {} adapte(s) au plan {} ({}) : {} / {}", lignes.stream()
                        .map(EmailRegimeService.LigneProgramme::id).toList(), plan.id(), origine,
                adaptation.categorie(), adaptation.intensite());

        EmailRegimeService.Resultat email = emailService.envoyer(plan, adaptation, lignes, origine.libelle());
        if (email.envoye() && !lignes.isEmpty()) {
            nouvelleTransaction.executeWithoutResult(s -> lignes.forEach(l ->
                    adaptationRepository.findByProgrammeId(l.id()).ifPresent(a -> {
                        a.setEmailEnvoye(true);
                        a.setEmailDestinataire(email.destinataire());
                    })));
        }
    }

    private EmailRegimeService.LigneProgramme enregistrer(ProgrammeSportif programme, PlanNutritionnelResponse plan,
                                                          RegleAdaptation.Adaptation adaptation, Origine origine) {
        AdaptationRegime a = adaptationRepository.findByProgrammeId(programme.getId()).orElseGet(() -> {
            AdaptationRegime nouvelle = new AdaptationRegime();
            nouvelle.setProgramme(programme);
            return nouvelle;
        });
        a.setPlanNutritionnelId(plan.id());
        a.setNutritionnisteId(plan.nutritionistId());
        a.setTitrePlan(tronquer(plan.titre(), 150));
        a.setObjectifNutritionnel(tronquer(plan.objectifNutritionnel(), 255));
        a.setCategorie(adaptation.categorie());
        a.setCaloriesJournalieres(adaptation.caloriesJournalieres());
        a.setIntensiteConseillee(adaptation.intensite());
        a.setSeancesParSemaine(adaptation.seancesParSemaine());
        a.setRecommandation(tronquer(adaptation.recommandation(), 1000));
        a.setDateAdaptation(LocalDateTime.now());
        a.setOrigine(origine.name());
        a.setEmailEnvoye(false);
        a.setEmailDestinataire(null);
        adaptationRepository.save(a);
        return new EmailRegimeService.LigneProgramme(programme.getId(), programme.getTitre(),
                programme.getObjectifSportif(), String.valueOf(programme.getNiveau()),
                String.valueOf(programme.getStatut()));
    }

    private PlanNutritionnelResponse lirePlan(Long planId) {
        try {
            return nutritionClient.plan(planId);
        } catch (FeignException e) {
            if (e.status() == 404) {
                return null;
            }
            log.warn("Nutrition Service injoignable pour le plan {} (statut {})", planId, e.status());
            throw new NutritionServiceIndisponibleException(e);
        }
    }

    private static String tronquer(String texte, int max) {
        return texte == null || texte.length() <= max ? texte : texte.substring(0, max);
    }
}
