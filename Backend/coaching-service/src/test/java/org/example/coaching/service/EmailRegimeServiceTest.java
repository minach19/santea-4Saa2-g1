package org.example.coaching.service;

import feign.FeignException;
import feign.Request;
import org.example.coaching.client.UserClient;
import org.example.coaching.dto.ContactProfessionnel;
import org.example.coaching.dto.PlanNutritionnelResponse;
import org.example.coaching.dto.RepasPlanifieResponse;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.HashMap;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.given;
import static org.mockito.BDDMockito.willThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

/** Email de reponse au nutritionniste : JavaMailSender et User Service simules. */
class EmailRegimeServiceTest {

    private static final PlanNutritionnelResponse PLAN = new PlanNutritionnelResponse(12L, 7L, 3L,
            "Plan minceur", null, LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31), "Perte de poids", "ACTIF",
            List.of(new RepasPlanifieResponse(1L, 12L, "Salade", "DEJEUNER", null, 500, LocalTime.of(12, 30)),
                    new RepasPlanifieResponse(2L, 12L, "Avoine", "PETIT_DEJEUNER", null, 350, LocalTime.of(7, 30))));
    private static final List<EmailRegimeService.LigneProgramme> PROGRAMMES =
            List.of(new EmailRegimeService.LigneProgramme(65L, "Remise en forme", "Endurance", "DEBUTANT", "EN_COURS"));
    private static final ContactProfessionnel LEILA =
            new ContactProfessionnel(3L, "Leila", "Gharbi", "leila.gharbi@santea.tn", "NUTRITIONNISTE");

    private final JavaMailSender mail = mock(JavaMailSender.class);
    private final UserClient users = mock(UserClient.class);

    @SuppressWarnings("unchecked")
    private EmailRegimeService service(boolean actif, String redirection) {
        ObjectProvider<JavaMailSender> provider = mock(ObjectProvider.class);
        given(provider.getIfAvailable()).willReturn(mail);
        return new EmailRegimeService(provider, users, actif, "santea.coaching@gmail.com", redirection);
    }

    private static RegleAdaptation.Adaptation adaptation() {
        return RegleAdaptation.appliquer(PLAN);
    }

    @Test
    void envoieAuNutritionnisteAvecRegimeEtProgrammeAdapte() {
        given(users.contact(3L)).willReturn(LEILA);

        EmailRegimeService.Resultat r = service(true, "").envoyer(PLAN, adaptation(), PROGRAMMES, "plan nutritionnel modifie");

        ArgumentCaptor<SimpleMailMessage> envoye = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mail).send(envoye.capture());
        SimpleMailMessage m = envoye.getValue();
        assertThat(m.getTo()).containsExactly("leila.gharbi@santea.tn");
        assertThat(m.getFrom()).isEqualTo("santea.coaching@gmail.com");
        assertThat(m.getSubject()).contains("Plan minceur").contains("patient n° 7");
        assertThat(m.getText())
                .contains("Bonjour Leila Gharbi")
                .contains("Objectif nutritionnel : Perte de poids")
                .contains("PETIT_DEJEUNER - Avoine a 07:30 (350 kcal)")
                .contains("Total : 850 kcal par jour")
                .contains("Intensite conseillee : MODEREE")
                .contains("Programme n° 65 \"Remise en forme\"")
                .doesNotContain("Mode demonstration");
        // le petit-dejeuner (7:30) est liste avant le dejeuner (12:30)
        assertThat(m.getText().indexOf("Avoine")).isLessThan(m.getText().indexOf("Salade"));
        assertThat(r).isEqualTo(new EmailRegimeService.Resultat(true, "leila.gharbi@santea.tn"));
    }

    @Test
    void redirectionDeDemonstration() {
        given(users.contact(3L)).willReturn(LEILA);

        EmailRegimeService.Resultat r = service(true, "demo@gmail.com").envoyer(PLAN, adaptation(), List.of(), "x");

        ArgumentCaptor<SimpleMailMessage> envoye = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mail).send(envoye.capture());
        assertThat(envoye.getValue().getTo()).containsExactly("demo@gmail.com");
        assertThat(envoye.getValue().getText())
                .startsWith("(Mode demonstration : ce message est destine a leila.gharbi@santea.tn)")
                .contains("pas encore de programme sportif");
        assertThat(r.destinataire()).isEqualTo("demo@gmail.com");
    }

    @Test
    void desactiveParDefautRienNEstEnvoye() {
        EmailRegimeService.Resultat r = service(false, "").envoyer(PLAN, adaptation(), PROGRAMMES, "x");
        assertThat(r.envoye()).isFalse();
        verifyNoInteractions(mail, users);
    }

    @Test
    void nutritionnisteIntrouvableOuServeurMailEnPanne() {
        Request requete = Request.create(Request.HttpMethod.GET, "/api/users/3/contact", new HashMap<>(),
                null, StandardCharsets.UTF_8, null);
        given(users.contact(3L)).willThrow(new FeignException.NotFound("absent", requete, null, null));
        assertThat(service(true, "").envoyer(PLAN, adaptation(), PROGRAMMES, "x").envoye()).isFalse();
        verify(mail, never()).send(any(SimpleMailMessage.class));

        // willReturn(...).given(...) : ne rappelle pas contact(3L), deja programme pour echouer
        org.mockito.BDDMockito.willReturn(LEILA).given(users).contact(3L);
        willThrow(new MailSendException("SMTP refuse")).given(mail).send(any(SimpleMailMessage.class));
        assertThat(service(true, "").envoyer(PLAN, adaptation(), PROGRAMMES, "x").envoye()).isFalse();
    }
}
