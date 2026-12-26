package tn.esprit.sante.analyse;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import tn.esprit.sante.analyse.entities.ModuleNotification;
import tn.esprit.sante.analyse.entities.Notification;
import tn.esprit.sante.analyse.messaging.NotificationConsumer;
import tn.esprit.sante.analyse.repositories.AppareilPushRepository;
import tn.esprit.sante.analyse.repositories.NotificationRepository;
import tn.esprit.sante.analyse.repositories.ResultatAnalyseRepository;
import tn.esprit.sante.analyse.services.EmailRendezVousService;
import tn.esprit.sante.analyse.services.FirebaseService;
import tn.esprit.sante.analyse.services.NotificationService;

import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Evenements des autres modules : ni broker, ni base, ni Firebase, ni serveur mail. */
class NotificationConsumerTest {

    private static final String EMAIL = "{\"rendezVousId\":\"r1\",\"email\":\"patient@exemple.test\",\"prenom\":\"Ines\",\"nutrition\":false,"
            + "\"dateRendezVous\":\"2026-12-28\",\"heureDebut\":\"10:30\"}";

    private final NotificationRepository repository = mock(NotificationRepository.class);
    private final FirebaseService firebase = mock(FirebaseService.class);
    private final JavaMailSender sender = mock(JavaMailSender.class);

    @BeforeEach
    void preparer() {
        when(repository.save(any())).thenAnswer(i -> i.getArgument(0));
        when(sender.createMimeMessage()).thenAnswer(i -> new MimeMessage((Session) null));
    }

    @Test
    void notifieUneReservationConfirmeeALaPharmacie() throws Exception {
        consumer("", "").recevoirReservation(message("ReservationConfirmed", reservation("ReservationConfirmed", "13", "")));
        Notification n = enregistree();
        assertEquals(13L, n.getUserId());
        assertEquals("Réservation confirmée", n.getTitre());
        assertEquals("/patient/pharmacie/reservations", n.getLien());
    }

    @Test
    void previentLePharmacienDUneDemande() throws Exception {
        consumer("", "").recevoirReservation(message("ReservationRequested", reservation("ReservationRequested", "13",
                ",\"pharmacienId\":18,\"pharmacyId\":\"Lac 2 (démo)\"")));
        Notification n = enregistree();
        assertEquals(18L, n.getUserId());
        assertEquals("1 unité demandée par un patient.", n.getMessage());
        assertEquals("/pharmacien/reservations?pharmacie=Lac%202%20%28d%C3%A9mo%29", n.getLien());
    }

    @Test
    void ignoreUneDemandeSansPharmacien() throws Exception {
        consumer("", "").recevoirReservation(message("ReservationRequested", reservation("ReservationRequested", "13", "")));
        verify(repository, never()).save(any());
    }

    @Test
    void expliqueUneReservationRefusee() throws Exception {
        consumer("", "").recevoirReservation(message("ReservationRejected",
                reservation("ReservationRejected", "13", ",\"motifRefus\":\"STOCK_INSUFFISANT\"")));
        assertTrue(enregistree().getMessage().contains("pas assez de stock"));
    }

    @Test
    void ignoreUneReservationSansPatientNumerique() throws Exception {
        consumer("", "").recevoirReservation(message("ReservationConfirmed", reservation("ReservationConfirmed", "\"abc\"", "")));
        verify(repository, never()).save(any());
    }

    /** Meme forme que le DomainEvent publie par pharmacy-stock-service. */
    private static String reservation(String type, String patientId, String suite) {
        return "{\"eventId\":\"7b1c0c52-7a0e-4a52-9a53-0d7f3f1f0a11\",\"eventType\":\"" + type + "\",\"occurredAt\":\"2026-12-27T10:00:00Z\","
                + "\"aggregateId\":\"r1\",\"payload\":{\"reservationId\":\"r1\",\"patientId\":" + patientId + ",\"quantite\":1" + suite + "}}";
    }

    @Test
    void notifieUnProgrammeSportif() throws Exception {
        consumer("", "").recevoir(message("notification.coaching",
                "{\"eventId\":\"c1\",\"userId\":13,\"module\":\"COACHING\",\"titre\":\"Programme\",\"message\":\"Prêt\"}"));
        assertEquals("/patient/coaching", enregistree().getLien());
    }

    @Test
    void notifieUnEvenementDeSante() throws Exception {
        consumer("", "").recevoir(message("notification.sante",
                "{\"eventId\":\"e1\",\"userId\":11,\"module\":\"SANTE\",\"titre\":\"Suivi\",\"message\":\"Enregistré\"}"));
        Notification n = enregistree();
        assertEquals(11L, n.getUserId());
        assertEquals("/patient/sante", n.getLien());
        assertEquals("Enregistré", n.getMessage());
    }

    @Test
    void notifieUnRendezVousConfirme() throws Exception {
        consumer("", "").recevoirRendezVous(message("appointment.confirmed", rdv("11", "null", "\"2026-12-28\"")));
        Notification n = enregistree();
        assertEquals(ModuleNotification.RENDEZ_VOUS, n.getModule());
        assertTrue(n.getMessage().contains("28/12/2026 à 10:30"));
        assertEquals(36, n.getEventId().length());
    }

    @Test
    void accepteLaDateEnTableauEtReconnaitLaNutrition() throws Exception {
        consumer("", "").recevoirRendezVous(message("appointment.cancelled", rdv("11", "\"5\"", "[2026,12,28]")));
        Notification n = enregistree();
        assertEquals("/patient/rendez-vous/nutrition", n.getLien());
        assertEquals("Rendez-vous annulé", n.getTitre());
    }

    @Test
    void ignoreUnMessageDejaTraiteEtUnPatientInconnu() throws Exception {
        when(repository.existsByEventId(anyString())).thenReturn(true);
        consumer("", "").recevoirRendezVous(message("appointment.confirmed", rdv("11", "null", "\"2026-12-28\"")));
        consumer("", "").recevoirRendezVous(message("appointment.confirmed", rdv("abc", "null", "\"2026-12-28\"")));
        verify(repository, never()).save(any());
        verifyNoInteractions(firebase);
    }

    @Test
    void envoieLEmailDeConfirmation() throws Exception {
        consumer("secret", "").recevoirEmail(message("appointment.confirmed.email", EMAIL));
        MimeMessage m = envoye();
        assertEquals("patient@exemple.test", m.getAllRecipients()[0].toString());
        assertEquals("Votre rendez-vous est confirmé", m.getSubject());
        String texte = m.getContent().toString();
        assertTrue(texte.contains("Bonjour Ines") && texte.contains("lundi 28 décembre 2026") && texte.contains("10:30"));
    }

    @Test
    void redirigeLesEmailsDeDemonstration() throws Exception {
        consumer("secret", "demo@exemple.test").recevoirEmail(message("appointment.confirmed.email", EMAIL));
        assertEquals("demo@exemple.test", envoye().getAllRecipients()[0].toString());
    }

    @Test
    void nEnvoieRienSansMotDePasse() throws Exception {
        consumer("", "").recevoirEmail(message("appointment.confirmed.email", EMAIL));
        verifyNoInteractions(sender);
    }

    @Test
    void unEchecDEnvoiRemonteARabbitMq() {
        doThrow(new MailSendException("refuse")).when(sender).send(any(MimeMessage.class));
        assertThrows(MailSendException.class,
                () -> consumer("secret", "").recevoirEmail(message("appointment.confirmed.email", EMAIL)));
    }

    private NotificationConsumer consumer(String motDePasse, String redirection) {
        return new NotificationConsumer(
                new NotificationService(repository, mock(AppareilPushRepository.class), mock(ResultatAnalyseRepository.class), firebase),
                new EmailRendezVousService(sender, "santea@exemple.test", motDePasse, redirection, "http://localhost:4200"),
                new ObjectMapper().registerModule(new JavaTimeModule()));
    }

    private Notification enregistree() {
        ArgumentCaptor<Notification> captor = ArgumentCaptor.forClass(Notification.class);
        verify(repository).save(captor.capture());
        verify(firebase).envoyer(captor.getValue());
        return captor.getValue();
    }

    private MimeMessage envoye() {
        ArgumentCaptor<MimeMessage> captor = ArgumentCaptor.forClass(MimeMessage.class);
        verify(sender).send(captor.capture());
        return captor.getValue();
    }

    private static String rdv(String patient, String nutritionniste, String date) {
        return "{\"rendezVousId\":\"r1\",\"patientId\":\"" + patient + "\",\"doctorId\":\"3\",\"nutritionistId\":" + nutritionniste
                + ",\"dateRendezVous\":" + date + ",\"heureDebut\":\"10:30\",\"motif\":\"x\"}";
    }

    private static Message message(String cle, String json) {
        MessageProperties p = new MessageProperties();
        p.setReceivedRoutingKey(cle);
        return new Message(json.getBytes(StandardCharsets.UTF_8), p);
    }
}
