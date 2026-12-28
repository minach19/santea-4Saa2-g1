package org.example.coaching.config;

import com.nimbusds.jose.JOSEObjectType;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import feign.FeignException;
import org.example.coaching.client.UserClient;
import org.example.coaching.controller.MesProgrammesController;
import org.example.coaching.controller.ObjectifSportifController;
import org.example.coaching.controller.PlanNutritionnelController;
import org.example.coaching.controller.ProgrammeController;
import org.example.coaching.controller.SeanceController;
import org.example.coaching.controller.SuiviProgrammeController;
import org.example.coaching.dto.GenerationSeancesResponse;
import org.example.coaching.dto.ProgrammeResponse;
import org.example.coaching.dto.SeanceResponse;
import org.example.coaching.entity.IntensiteSeance;
import org.example.coaching.entity.NiveauProgramme;
import org.example.coaching.entity.StatutProgramme;
import org.example.coaching.entity.StatutSeance;
import org.example.coaching.service.MesProgrammesService;
import org.example.coaching.service.PlanNutritionnelService;
import org.example.coaching.service.ProgrammeService;
import org.example.coaching.service.SeanceService;
import org.example.coaching.service.SuiviProgrammeService;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Date;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * Securite des API Coaching avec de vrais jetons signes (RS256), comme ceux de Keycloak.
 * Le decodeur de test applique les memes controles que celui cree par Spring Boot a partir de issuer-uri :
 * signature, expiration (exp, nbf) et emetteur (iss). Aucune base, aucun Keycloak.
 */
@WebMvcTest(controllers = {ProgrammeController.class, SeanceController.class, PlanNutritionnelController.class,
        ObjectifSportifController.class, SuiviProgrammeController.class, MesProgrammesController.class})
@Import({SecurityConfig.class, CompteActif.class, SecurityConfigTest.DecodeurDeTest.class})
class SecurityConfigTest {

    static final String EMETTEUR = "http://localhost:8180/realms/santea";
    static RSAKey cle;
    static RSAKey autreCle;

    @TestConfiguration
    static class DecodeurDeTest {
        @Bean
        JwtDecoder jwtDecoder() throws Exception {
            NimbusJwtDecoder decodeur = NimbusJwtDecoder.withPublicKey(cle.toRSAPublicKey()).build();
            decodeur.setJwtValidator(JwtValidators.createDefaultWithIssuer(EMETTEUR));
            return decodeur;
        }
    }

    @Autowired
    private MockMvc mvc;
    @MockitoBean
    private ProgrammeService programmes;
    @MockitoBean
    private SeanceService seances;
    @MockitoBean
    private PlanNutritionnelService plans;
    @MockitoBean
    private SuiviProgrammeService suivi;
    @MockitoBean
    private MesProgrammesService mesProgrammes;
    @MockitoBean
    private UserClient utilisateurs;

    private static final ProgrammeResponse PROGRAMME = new ProgrammeResponse(66L, 7L, 4L, "TEST", null, "x",
            NiveauProgramme.DEBUTANT, LocalDate.of(2026, 12, 1), null, 4, StatutProgramme.EN_PREPARATION);
    private static final SeanceResponse SEANCE = new SeanceResponse(5L, 66L, "TEST", null,
            LocalDateTime.of(2026, 12, 15, 18, 30), 45, IntensiteSeance.MODEREE, StatutSeance.PLANIFIEE, null);
    private static final String CORPS_PROGRAMME = """
            {"patientId":7,"coachId":4,"titre":"TEST","objectifSportif":"x","niveau":"DEBUTANT",
             "dateDebut":"2026-12-01","dureeSemaines":4}""";
    private static final String CORPS_SEANCE = """
            {"titre":"TEST","datePrevue":"2026-12-15T18:30:00","duree":45,"intensite":"MODEREE"}""";

    @BeforeAll
    static void cles() throws Exception {
        cle = new RSAKeyGenerator(2048).keyID("cle-test").generate();
        autreCle = new RSAKeyGenerator(2048).keyID("cle-test").generate();
    }

    @BeforeEach
    void donnees() {
        given(programmes.lister(any())).willReturn(List.of(PROGRAMME));
        given(programmes.trouverParId(anyLong())).willReturn(PROGRAMME);
        given(programmes.creer(any())).willReturn(PROGRAMME);
        given(programmes.modifier(anyLong(), any())).willReturn(PROGRAMME);
        given(seances.creer(anyLong(), any())).willReturn(SEANCE);
        given(seances.trouverParId(anyLong())).willReturn(SEANCE);
        given(seances.modifier(anyLong(), any())).willReturn(SEANCE);
        given(seances.modifierStatut(anyLong(), any())).willReturn(SEANCE);
        given(seances.listerToutes()).willReturn(List.of(SEANCE));
        given(suivi.genererSeances(anyLong())).willReturn(new GenerationSeancesResponse(66L, 1, 0, 3,
                IntensiteSeance.MODEREE, "test", List.of(SEANCE)));
    }

    // ---------- jetons ----------

    private static String jeton(RSAKey signature, String emetteur, Instant expiration, Map<String, Object> claims)
            throws Exception {
        JWTClaimsSet.Builder c = new JWTClaimsSet.Builder()
                .issuer(emetteur).subject("utilisateur-test")
                .issueTime(Date.from(Instant.now().minusSeconds(60)))
                .expirationTime(Date.from(expiration));
        claims.forEach(c::claim);
        SignedJWT jwt = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.RS256).keyID("cle-test")
                .type(JOSEObjectType.JWT).build(), c.build());
        jwt.sign(new RSASSASigner(signature));
        return jwt.serialize();
    }

    private static String jetonRoles(String... roles) throws Exception {
        return jeton(cle, EMETTEUR, Instant.now().plusSeconds(300), Map.of("realm_access", Map.of("roles", List.of(roles))));
    }

    private MvcResult appel(MockHttpServletRequestBuilder requete, String jeton) throws Exception {
        if (jeton != null) {
            requete.header(HttpHeaders.AUTHORIZATION, "Bearer " + jeton);
        }
        return mvc.perform(requete).andReturn();
    }

    private static List<MockHttpServletRequestBuilder> toutesLesRoutes() {
        return List.of(
                get("/api/coaching/programmes"),
                get("/api/coaching/programmes?patientId=7"),
                get("/api/coaching/programmes/66"),
                get("/api/coaching/programmes/66/details"),
                post("/api/coaching/programmes").contentType(MediaType.APPLICATION_JSON).content(CORPS_PROGRAMME),
                put("/api/coaching/programmes/66").contentType(MediaType.APPLICATION_JSON).content(CORPS_PROGRAMME),
                delete("/api/coaching/programmes/66"),
                get("/api/coaching/programmes/66/plans-nutritionnels"),
                post("/api/coaching/programmes/66/seances").contentType(MediaType.APPLICATION_JSON).content(CORPS_SEANCE),
                get("/api/coaching/seances"),
                get("/api/coaching/seances/5"),
                put("/api/coaching/seances/5").contentType(MediaType.APPLICATION_JSON).content(CORPS_SEANCE),
                patch("/api/coaching/seances/5/statut").contentType(MediaType.APPLICATION_JSON).content("{\"statut\":\"REALISEE\"}"),
                delete("/api/coaching/seances/5"),
                post("/api/coaching/programmes/66/generer-seances"),
                get("/api/coaching/programmes/66/statistiques"),
                get("/api/coaching/programmes/66/charge"),
                get("/api/coaching/programmes/66/ajustements"));
    }

    // ---------- 401 ----------

    @Test
    void sansJeton401SurToutesLesRoutes() throws Exception {
        for (MockHttpServletRequestBuilder r : toutesLesRoutes()) {
            MvcResult res = appel(r, null);
            assertThat(res.getResponse().getStatus()).as(r.toString()).isEqualTo(401);
            assertThat(res.getResponse().getHeader(HttpHeaders.WWW_AUTHENTICATE)).isEqualTo("Bearer");
        }
        verifyNoInteractions(programmes, seances, plans, suivi);
    }

    @Test
    void reponse401ClaireSansDetailTechnique() throws Exception {
        MvcResult res = appel(get("/api/coaching/programmes"), null);
        assertThat(res.getResponse().getContentType()).startsWith("application/problem+json");
        assertThat(res.getResponse().getContentAsString())
                .contains("\"status\":401", "Authentification requise", "jeton Bearer est requis")
                .doesNotContain("Exception", "org.springframework");
    }

    @ParameterizedTest
    @ValueSource(strings = {"expire", "falsifie", "autre-emetteur", "illisible", "non-signe", "pas-encore-valide"})
    void jetonInvalide401(String cas) throws Exception {
        Map<String, Object> coach = Map.of("realm_access", Map.of("roles", List.of("COACH")));
        String jeton = switch (cas) {
            case "expire" -> jeton(cle, EMETTEUR, Instant.now().minusSeconds(600), coach);
            case "falsifie" -> jeton(autreCle, EMETTEUR, Instant.now().plusSeconds(300), coach);
            case "autre-emetteur" -> jeton(cle, "http://localhost:8180/realms/autre", Instant.now().plusSeconds(300), coach);
            case "illisible" -> "abc.def.ghi";
            case "non-signe" -> {
                String[] p = jeton(cle, EMETTEUR, Instant.now().plusSeconds(300), coach).split("\\.");
                yield "eyJhbGciOiJub25lIn0." + p[1] + ".";
            }
            default -> jeton(cle, EMETTEUR, Instant.now().plusSeconds(300),
                    Map.of("realm_access", Map.of("roles", List.of("COACH")), "nbf", Instant.now().plusSeconds(600).getEpochSecond()));
        };
        MvcResult res = appel(get("/api/coaching/programmes"), jeton);
        assertThat(res.getResponse().getStatus()).isEqualTo(401);
        assertThat(res.getResponse().getHeader(HttpHeaders.WWW_AUTHENTICATE)).isEqualTo("Bearer error=\"invalid_token\"");
        assertThat(res.getResponse().getContentAsString())
                .contains("invalide ou expire")
                .doesNotContain("Jwt expired", "signature", "iss");
        verifyNoInteractions(programmes);
    }

    // ---------- 403 ----------

    @ParameterizedTest
    @ValueSource(strings = {"PATIENT", "MEDECIN", "NUTRITIONNISTE", "NUTRITIONIST", "DOCTOR", "coach", "ROLE_COACH"})
    void mauvaisRole403(String role) throws Exception {
        String jeton = jetonRoles(role);
        for (MockHttpServletRequestBuilder r : toutesLesRoutes()) {
            MvcResult res = appel(r, jeton);
            assertThat(res.getResponse().getStatus()).as(role + " " + r).isEqualTo(403);
        }
        MvcResult res = appel(get("/api/coaching/programmes"), jeton);
        assertThat(res.getResponse().getContentAsString()).contains("\"status\":403", "Acces refuse").doesNotContain(role);
        verifyNoInteractions(programmes, seances, plans, suivi);
    }

    @Test
    void sansRoleOuRoleDeClientSeulement403() throws Exception {
        String sansRole = jeton(cle, EMETTEUR, Instant.now().plusSeconds(300), Map.of());
        String roleDeClient = jeton(cle, EMETTEUR, Instant.now().plusSeconds(300),
                Map.of("resource_access", Map.of("santea-angular", Map.of("roles", List.of("COACH")))));
        assertThat(appel(get("/api/coaching/programmes"), sansRole).getResponse().getStatus()).isEqualTo(403);
        assertThat(appel(get("/api/coaching/programmes"), roleDeClient).getResponse().getStatus()).isEqualTo(403);
    }

    // ---------- espace patient ----------

    @Test
    void lePatientLitSeulementSesProgrammes() throws Exception {
        String patient = jetonRoles("PATIENT");
        assertThat(appel(get("/api/coaching/mes-programmes"), patient).getResponse().getStatus()).isEqualTo(200);
        verify(mesProgrammes).lister(patient);
        assertThat(appel(post("/api/coaching/mes-programmes"), patient).getResponse().getStatus()).isEqualTo(403);
        assertThat(appel(get("/api/coaching/mes-programmes"), jetonRoles("COACH")).getResponse().getStatus()).isEqualTo(403);
        assertThat(appel(get("/api/coaching/mes-programmes"), null).getResponse().getStatus()).isEqualTo(401);
    }

    // ---------- autorise ----------

    @ParameterizedTest
    @ValueSource(strings = {"COACH"})
    void coachAutoriseSurToutLeCrud(String role) throws Exception {
        String jeton = jetonRoles("offline_access", role, "uma_authorization");
        int[] attendus = {200, 200, 200, 200, 201, 200, 204, 200, 201, 200, 200, 200, 200, 204, 201, 200, 200, 200};
        List<MockHttpServletRequestBuilder> routes = toutesLesRoutes();
        for (int i = 0; i < routes.size(); i++) {
            assertThat(appel(routes.get(i), jeton).getResponse().getStatus()).as(role + " " + routes.get(i)).isEqualTo(attendus[i]);
        }
    }

    @Test
    void objectifsSportifsLisiblesParNutritionnisteUniquementEnLecture() throws Exception {
        given(programmes.objectifsDuPatient(7L)).willReturn(List.of());
        for (String role : List.of("NUTRITIONNISTE", "COACH")) {
            assertThat(appel(get("/api/coaching/patients/7/objectifs"), jetonRoles(role)).getResponse().getStatus())
                    .as(role).isEqualTo(200);
        }
        assertThat(appel(get("/api/coaching/patients/7/objectifs"), jetonRoles("PATIENT")).getResponse().getStatus())
                .isEqualTo(403);
        // L'administration ne gere que les utilisateurs
        assertThat(appel(get("/api/coaching/patients/7/objectifs"), jetonRoles("ADMIN")).getResponse().getStatus())
                .isEqualTo(403);
        assertThat(appel(get("/api/coaching/programmes"), jetonRoles("ADMIN")).getResponse().getStatus())
                .isEqualTo(403);
        assertThat(appel(get("/api/coaching/patients/7/objectifs"), null).getResponse().getStatus()).isEqualTo(401);
        // Le nutritionniste ne peut rien faire d'autre dans Coaching
        assertThat(appel(get("/api/coaching/programmes"), jetonRoles("NUTRITIONNISTE")).getResponse().getStatus())
                .isEqualTo(403);
    }

    @Test
    void jetonCoachTransmisANutrition() throws Exception {
        String jeton = jetonRoles("COACH");
        appel(get("/api/coaching/programmes/66/plans-nutritionnels"), jeton);
        verify(plans).plansDuProgramme(eq(66L), eq("Bearer " + jeton));
    }

    // ---------- compte suspendu ----------

    @Test
    void unCompteSuspenduEstRefuseQuelQueSoitSonRole() throws Exception {
        given(utilisateurs.moi(any())).willThrow(mock(FeignException.Forbidden.class));
        for (String role : List.of("COACH", "ADMIN")) {
            assertThat(appel(get("/api/coaching/programmes"), jetonRoles(role)).getResponse().getStatus())
                    .as(role).isEqualTo(403);
        }
        assertThat(appel(get("/api/coaching/mes-programmes"), jetonRoles("PATIENT")).getResponse().getStatus())
                .isEqualTo(403);
        assertThat(appel(get("/api/coaching/patients/7/objectifs"), jetonRoles("NUTRITIONNISTE")).getResponse().getStatus())
                .isEqualTo(403);
        verifyNoInteractions(mesProgrammes);
    }

    @Test
    void sansReponseDeUserServiceRienNEstLisible() throws Exception {
        given(utilisateurs.moi(any())).willThrow(mock(FeignException.ServiceUnavailable.class));
        assertThat(appel(get("/api/coaching/programmes"), jetonRoles("COACH")).getResponse().getStatus()).isEqualTo(503);
    }

    // ---------- publics ----------

    @Test
    void supervisionEtPreflightPublics() throws Exception {
        // Pas d'actuator dans ce test : 404 (et non 401) prouve que l'acces n'est pas bloque par la securite
        for (String url : List.of("/actuator/health", "/actuator/health/liveness", "/actuator/info")) {
            assertThat(appel(get(url), null).getResponse().getStatus()).as(url).isNotIn(401, 403);
        }
        assertThat(appel(options("/api/coaching/programmes"), null).getResponse().getStatus()).isNotIn(401, 403);
        assertThat(appel(get("/actuator/env"), null).getResponse().getStatus()).isEqualTo(401);
    }

    @Test
    void aucuneSession() throws Exception {
        MvcResult res = appel(get("/api/coaching/programmes"), jetonRoles("COACH"));
        assertThat(res.getResponse().getHeader(HttpHeaders.SET_COOKIE)).isNull();
        assertThat(res.getRequest().getSession(false)).isNull();
    }
}
