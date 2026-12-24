package org.example.coaching.service;

import feign.FeignException;
import feign.Request;
import org.example.coaching.client.NutritionClient;
import org.example.coaching.dto.PlanNutritionnelResponse;
import org.example.coaching.dto.RepasPlanifieResponse;
import org.example.coaching.entity.AdaptationRegime;
import org.example.coaching.entity.CategorieRegime;
import org.example.coaching.entity.IntensiteSeance;
import org.example.coaching.entity.NiveauProgramme;
import org.example.coaching.entity.ProgrammeSportif;
import org.example.coaching.entity.StatutProgramme;
import org.example.coaching.exception.NutritionServiceIndisponibleException;
import org.example.coaching.messaging.TransactionFactice;
import org.example.coaching.repository.AdaptationRegimeRepository;
import org.example.coaching.repository.ProgrammeRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.HashMap;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

/** Coaching prend le regime dans Nutrition, adapte les programmes et repond par email. Sans base ni reseau. */
class AdaptationRegimeServiceTest {

    private final ProgrammeRepository programmes = mock(ProgrammeRepository.class);
    private final AdaptationRegimeRepository adaptations = mock(AdaptationRegimeRepository.class);
    private final NutritionClient nutrition = mock(NutritionClient.class);
    private final EmailRegimeService email = mock(EmailRegimeService.class);
    private AdaptationRegimeService service;

    @BeforeEach
    void init() {
        service = new AdaptationRegimeService(programmes, adaptations, nutrition, email, new TransactionFactice());
        given(adaptations.save(any())).willAnswer(a -> a.getArgument(0));
        given(email.envoyer(any(), any(), anyList(), anyString()))
                .willReturn(new EmailRegimeService.Resultat(true, "demo@gmail.com"));
    }

    private static PlanNutritionnelResponse plan(long id, String statut, LocalDate debut) {
        return new PlanNutritionnelResponse(id, 7L, 3L, "Plan " + id, null, debut, debut.plusDays(30),
                "Perte de poids", statut,
                List.of(new RepasPlanifieResponse(1L, id, "Salade", "DEJEUNER", null, 600, LocalTime.NOON)));
    }

    private static ProgrammeSportif programme(long id, StatutProgramme statut) {
        ProgrammeSportif p = new ProgrammeSportif();
        p.setId(id);
        p.setPatientId(7L);
        p.setTitre("Programme " + id);
        p.setObjectifSportif("Endurance");
        p.setNiveau(NiveauProgramme.DEBUTANT);
        p.setStatut(statut);
        return p;
    }

    @Test
    void planRecuAdapteLesProgrammesActifsEtEnvoieUnEmail() {
        ProgrammeSportif enCours = programme(65L, StatutProgramme.EN_COURS);
        ProgrammeSportif termine = programme(60L, StatutProgramme.TERMINE);
        given(nutrition.plan(12L)).willReturn(plan(12L, "ACTIF", LocalDate.of(2026, 12, 1)));
        given(programmes.findByPatientIdOrderByDateDebutDesc(7L)).willReturn(List.of(enCours, termine));
        given(programmes.findById(65L)).willReturn(Optional.of(enCours));
        given(adaptations.findByProgrammeId(65L)).willReturn(Optional.empty());

        int adaptes = service.adapterAuPlan(12L, 7L, AdaptationRegimeService.Origine.PLAN_MODIFIE);

        assertThat(adaptes).isEqualTo(1);
        ArgumentCaptor<AdaptationRegime> enregistree = ArgumentCaptor.forClass(AdaptationRegime.class);
        verify(adaptations).save(enregistree.capture());
        AdaptationRegime a = enregistree.getValue();
        assertThat(a.getProgramme()).isSameAs(enCours);
        assertThat(a.getPlanNutritionnelId()).isEqualTo(12L);
        assertThat(a.getCategorie()).isEqualTo(CategorieRegime.PERTE_DE_POIDS);
        assertThat(a.getIntensiteConseillee()).isEqualTo(IntensiteSeance.MODEREE);
        assertThat(a.getCaloriesJournalieres()).isEqualTo(600);
        assertThat(a.getOrigine()).isEqualTo("PLAN_MODIFIE");

        ArgumentCaptor<List<EmailRegimeService.LigneProgramme>> lignes = ArgumentCaptor.forClass(List.class);
        verify(email).envoyer(any(), any(), lignes.capture(), eq("plan nutritionnel modifie"));
        assertThat(lignes.getValue()).extracting(EmailRegimeService.LigneProgramme::id).containsExactly(65L);
    }

    @Test
    void sansProgrammeActifLeNutritionnisteEstQuandMemePrevenu() {
        given(nutrition.plan(12L)).willReturn(plan(12L, "BROUILLON", LocalDate.of(2026, 12, 1)));
        given(programmes.findByPatientIdOrderByDateDebutDesc(7L)).willReturn(List.of());

        assertThat(service.adapterAuPlan(12L, 7L, AdaptationRegimeService.Origine.PLAN_CREE)).isZero();

        verify(adaptations, never()).save(any());
        verify(email).envoyer(any(), any(), eq(List.of()), eq("nouveau plan nutritionnel"));
    }

    @Test
    void planAnnuleOuDUnAutrePatientIgnore() {
        given(nutrition.plan(12L)).willReturn(plan(12L, "ANNULE", LocalDate.of(2026, 12, 1)));
        assertThat(service.adapterAuPlan(12L, 7L, AdaptationRegimeService.Origine.PLAN_MODIFIE)).isZero();
        assertThat(service.adapterAuPlan(12L, 8L, AdaptationRegimeService.Origine.PLAN_MODIFIE)).isZero();
        verifyNoInteractions(email, adaptations);
    }

    @Test
    void nutritionInjoignableRemonteUneErreur() {
        Request requete = Request.create(Request.HttpMethod.GET, "/api/plans/12", new HashMap<>(),
                null, StandardCharsets.UTF_8, null);
        given(nutrition.plan(12L)).willThrow(new FeignException.ServiceUnavailable("503", requete, null, null));

        assertThatThrownBy(() -> service.adapterAuPlan(12L, 7L, AdaptationRegimeService.Origine.PLAN_CREE))
                .isInstanceOf(NutritionServiceIndisponibleException.class);
        verifyNoInteractions(email);
    }

    @Test
    void programmeDuCoachAdapteAuPlanActifLePlusRecent() {
        ProgrammeSportif p = programme(70L, StatutProgramme.EN_PREPARATION);
        given(nutrition.plansDuPatient(7L, null)).willReturn(List.of(
                plan(10L, "ACTIF", LocalDate.of(2026, 10, 1)),
                plan(11L, "ACTIF", LocalDate.of(2026, 12, 1)),
                plan(12L, "BROUILLON", LocalDate.of(2026, 12, 15))));
        given(programmes.findById(70L)).willReturn(Optional.of(p));
        given(adaptations.findByProgrammeId(70L)).willReturn(Optional.empty());

        service.adapterProgramme(70L, 7L, AdaptationRegimeService.Origine.PROGRAMME_CREE);

        ArgumentCaptor<AdaptationRegime> enregistree = ArgumentCaptor.forClass(AdaptationRegime.class);
        verify(adaptations).save(enregistree.capture());
        assertThat(enregistree.getValue().getPlanNutritionnelId()).isEqualTo(11L);
        verify(email, times(1)).envoyer(any(), any(), anyList(), eq("nouveau programme sportif"));
    }

    @Test
    void patientSansPlanAucuneAdaptation() {
        given(nutrition.plansDuPatient(7L, null)).willReturn(List.of());
        service.adapterProgramme(70L, 7L, AdaptationRegimeService.Origine.PROGRAMME_MODIFIE);
        verifyNoInteractions(adaptations, email);
    }

    // ---------- premier appel a Nutrition apres le demarrage : nouvelles tentatives ----------

    private static FeignException delaiDepasse() {
        Request requete = Request.create(Request.HttpMethod.GET, "/api/plans/patient/7", new HashMap<>(),
                null, StandardCharsets.UTF_8, null);
        return new FeignException.ServiceUnavailable("Read timed out", requete, null, null);
    }

    @Test
    void nutritionLenteAuPremierAppelLeProgrammeEstQuandMemeAdapte() {
        service.attentesMs = new long[]{0, 0, 0};
        ProgrammeSportif p = programme(70L, StatutProgramme.EN_COURS);
        given(nutrition.plansDuPatient(7L, null))
                .willThrow(delaiDepasse())
                .willReturn(List.of(plan(11L, "ACTIF", LocalDate.of(2026, 12, 1))));
        given(programmes.findById(70L)).willReturn(Optional.of(p));
        given(adaptations.findByProgrammeId(70L)).willReturn(Optional.empty());

        service.adapterAvecNouvellesTentatives(70L, 7L, AdaptationRegimeService.Origine.PROGRAMME_CREE);

        verify(nutrition, times(2)).plansDuPatient(7L, null);
        verify(adaptations).save(any());
        verify(email).envoyer(any(), any(), anyList(), eq("nouveau programme sportif"));
    }

    @Test
    void nutritionToujoursInjoignableAbandonApresTroisEssaisSansErreur() {
        service.attentesMs = new long[]{0, 0, 0};
        given(nutrition.plansDuPatient(7L, null)).willThrow(delaiDepasse());

        service.adapterAvecNouvellesTentatives(70L, 7L, AdaptationRegimeService.Origine.PROGRAMME_CREE);

        verify(nutrition, times(3)).plansDuPatient(7L, null);
        verifyNoInteractions(adaptations, email);
    }
}
