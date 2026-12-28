package com.santea.nutrition.securite;

import com.santea.nutrition.entities.PlanNutritionnel;
import com.santea.nutrition.repository.*;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AccesTest {

    private final UtilisateurClient utilisateurs = mock(UtilisateurClient.class);
    private final PlanNutritionnelRepository plans = mock(PlanNutritionnelRepository.class);
    private final RepasPlanifieRepository repas = mock(RepasPlanifieRepository.class);
    private final Acces acces = new Acces(utilisateurs, plans, repas);

    @BeforeEach
    void planDuPatient13ParLeNutritionniste20() {
        PlanNutritionnel p = new PlanNutritionnel();
        p.setId(3L);
        p.setPatientId(13L);
        p.setNutritionistId(20L);
        when(plans.findById(3L)).thenReturn(Optional.of(p));
        when(repas.planDuRepas(8L)).thenReturn(Optional.of(p));
    }

    private void connecter(String role, long numero) {
        Jwt jwt = Jwt.withTokenValue("jeton").header("alg", "none").subject("x").build();
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt, List.of(new SimpleGrantedAuthority("ROLE_" + role))));
        when(utilisateurs.numero("jeton")).thenReturn(numero);
    }

    private void refuse(org.junit.jupiter.api.function.Executable action) { assertThrows(AccessDeniedException.class, action); }

    @AfterEach
    void deconnecter() { SecurityContextHolder.clearContext(); }

    @Test
    void lePatientAtteintSeulementSesPlans() {
        connecter("PATIENT", 13);
        assertDoesNotThrow(() -> { acces.lirePatient(13L); acces.lirePlan(3L); acces.lireRepas(8L); acces.modifierPlan(3L); });
        connecter("PATIENT", 11);
        refuse(() -> acces.lirePatient(13L));
        refuse(() -> acces.lirePlan(3L));
        refuse(() -> acces.lireRepas(8L));
        refuse(() -> acces.modifierPlan(3L));
        refuse(() -> acces.modifierRepas(8L));
        refuse(() -> acces.ecrirePour(13L, 20L));
    }

    @Test
    void leNutritionnisteLitToutMaisModifieSeulementSesPlans() {
        connecter("NUTRITIONNISTE", 20);
        assertDoesNotThrow(() -> { acces.modifierPlan(3L); acces.modifierRepas(8L); acces.ecrirePour(13L, 20L); acces.lireNutritionniste(20L); });
        connecter("NUTRITIONNISTE", 21);
        assertDoesNotThrow(() -> acces.lirePlan(3L));
        refuse(() -> acces.modifierPlan(3L));
        refuse(() -> acces.modifierRepas(8L));
        refuse(() -> acces.ecrirePour(13L, 20L));
        refuse(() -> acces.lireNutritionniste(20L));
    }

    @Test
    void leCoachLitEtLAdministrationNAccedeARien() {
        connecter("COACH", 30);
        assertDoesNotThrow(() -> acces.lirePlan(3L));
        refuse(() -> acces.modifierPlan(3L));
        connecter("ADMIN", 1);
        refuse(() -> acces.lirePlan(3L));
        refuse(() -> acces.lirePatient(13L));
        refuse(() -> acces.modifierPlan(3L));
        refuse(() -> acces.ecrirePour(13L, 20L));
    }

    @Test
    void unPlanInconnuOuUneConnexionAbsenteSontRefuses() {
        connecter("PATIENT", 13);
        refuse(() -> acces.lirePlan(99L));
        SecurityContextHolder.clearContext();
        refuse(() -> acces.lirePatient(13L));
    }
}
