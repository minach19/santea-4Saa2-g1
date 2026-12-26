package tn.esprit.sante.analyse.messaging;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import tn.esprit.sante.analyse.config.NotificationRabbitConfig;
import tn.esprit.sante.analyse.entities.ModuleNotification;
import tn.esprit.sante.analyse.services.EmailRendezVousService;
import tn.esprit.sante.analyse.services.NotificationService;

import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.format.DateTimeFormatter;
import java.util.UUID;

/**
 * Lit les evenements des autres modules et previent le patient. Apres 3 echecs, le message part dans la DLQ.
 * Les services publient du JSON en texte : il est lu ici, sans dependre de leurs classes.
 */
@Component
public class NotificationConsumer {

    private static final Logger log = LoggerFactory.getLogger(NotificationConsumer.class);
    /** Le corps du message est lu ici : le convertisseur JSON des analyses ne doit pas s'en charger. */
    private static final String TEXTE = "#{new org.springframework.amqp.support.converter.SimpleMessageConverter()}";
    private static final DateTimeFormatter JOUR = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final NotificationService notifications;
    private final EmailRendezVousService emails;
    private final ObjectMapper json;

    public NotificationConsumer(NotificationService notifications, EmailRendezVousService emails, ObjectMapper json) {
        this.notifications = notifications;
        this.emails = emails;
        this.json = json;
    }

    @RabbitListener(queues = NotificationRabbitConfig.QUEUE, messageConverter = TEXTE)
    public void recevoir(Message message) throws IOException {
        notifications.traiter(json.readValue(message.getBody(), NotificationEvent.class));
    }

    @RabbitListener(queues = NotificationRabbitConfig.QUEUE_RDV, messageConverter = TEXTE)
    public void recevoirRendezVous(Message message) throws IOException {
        RendezVousEvent rdv = json.readValue(message.getBody(), RendezVousEvent.class);
        if (rdv.patientId() == null || !rdv.patientId().matches("\\d{1,18}")) {
            log.warn("Rendez-vous {} ignore : identifiant du patient non numerique", rdv.rendezVousId());
            return;
        }
        String cle = message.getMessageProperties().getReceivedRoutingKey();
        String quand = "le " + rdv.dateRendezVous().format(JOUR) + " à " + rdv.heureDebut();
        String titre;
        String texte;
        switch (cle) {
            case NotificationRabbitConfig.RDV_CREE -> {
                titre = "Demande de rendez-vous enregistrée";
                texte = "Rendez-vous demandé " + quand + ", en attente de confirmation.";
            }
            case NotificationRabbitConfig.RDV_CONFIRME -> {
                titre = "Rendez-vous confirmé";
                texte = "Votre rendez-vous est confirmé " + quand + ".";
            }
            case NotificationRabbitConfig.RDV_ANNULE -> {
                titre = "Rendez-vous annulé";
                texte = "Votre rendez-vous prévu " + quand + " est annulé.";
            }
            default -> {
                log.warn("Evenement de rendez-vous inconnu : {}", cle);
                return;
            }
        }
        boolean nutrition = rdv.nutritionistId() != null && !rdv.nutritionistId().isBlank();
        // Meme rendez-vous et meme etape : meme identifiant, donc une seule notification.
        String eventId = UUID.nameUUIDFromBytes((cle + ":" + rdv.rendezVousId()).getBytes(StandardCharsets.UTF_8)).toString();
        notifications.traiter(new NotificationEvent(eventId, Long.valueOf(rdv.patientId()),
                nutrition ? ModuleNotification.RENDEZ_VOUS_NUTRITION : ModuleNotification.RENDEZ_VOUS, titre, texte));
    }

    /** Demande : previent le pharmacien ; reponse : previent le patient. Le nom du medicament n'est ni recu ni affiche. L'eventId de la pharmacie evite les doublons. */
    @RabbitListener(queues = NotificationRabbitConfig.QUEUE_PHARMACIE, messageConverter = TEXTE)
    public void recevoirReservation(Message message) throws IOException {
        ReservationEvent r = json.readValue(message.getBody(), ReservationEvent.class);
        if (NotificationRabbitConfig.RESERVATION_DEMANDEE.equals(r.eventType())) {
            prevenirPharmacien(r);
            return;
        }
        String patientId = r.payload() == null ? null : r.payload().patientId();
        if (patientId == null || !patientId.matches("\\d{1,18}")) {
            log.warn("Reservation {} ignoree : identifiant du patient non numerique", r.aggregateId());
            return;
        }
        String titre;
        String texte;
        switch (String.valueOf(r.eventType())) {
            case NotificationRabbitConfig.RESERVATION_CONFIRMEE -> {
                titre = "Réservation confirmée";
                texte = "Votre réservation est prête à être retirée à la pharmacie.";
            }
            case NotificationRabbitConfig.RESERVATION_REFUSEE -> {
                titre = "Réservation refusée";
                texte = "STOCK_INSUFFISANT".equals(r.payload().motifRefus())
                        ? "La pharmacie n'a pas assez de stock pour votre réservation."
                        : "Ce produit n'est plus disponible dans cette pharmacie.";
            }
            default -> {
                log.warn("Evenement de pharmacie inconnu : {}", r.eventType());
                return;
            }
        }
        notifications.traiter(new NotificationEvent(r.eventId(), Long.valueOf(patientId),
                ModuleNotification.PHARMACIE, titre, texte));
    }

    /** Le patient n'est pas nomme : le message peut s'afficher sur l'ecran du telephone. */
    private void prevenirPharmacien(ReservationEvent r) {
        ReservationEvent.Payload p = r.payload();
        if (p == null || p.pharmacienId() == null || !p.pharmacienId().matches("\\d{1,18}")) {
            log.warn("Demande de reservation {} : pharmacien inconnu, personne n'est prevenu", r.aggregateId());
            return;
        }
        String texte = p.quantite() + (p.quantite() > 1 ? " unités demandées" : " unité demandée") + " par un patient.";
        String page = p.pharmacyId() == null ? null
                : "pharmacie=" + URLEncoder.encode(p.pharmacyId(), StandardCharsets.UTF_8).replace("+", "%20");
        notifications.traiter(new NotificationEvent(r.eventId(), Long.valueOf(p.pharmacienId()),
                ModuleNotification.PHARMACIE_DEMANDE, "Nouvelle demande de réservation", texte), page);
    }

    @RabbitListener(queues = NotificationRabbitConfig.QUEUE_EMAIL, messageConverter = TEXTE)
    public void recevoirEmail(Message message) throws IOException {
        emails.envoyer(json.readValue(message.getBody(), EmailRendezVousEvent.class));
    }
}
