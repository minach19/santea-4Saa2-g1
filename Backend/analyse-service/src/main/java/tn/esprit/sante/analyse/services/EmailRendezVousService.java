package tn.esprit.sante.analyse.services;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailPreparationException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import tn.esprit.sante.analyse.messaging.EmailRendezVousEvent;

import java.io.UnsupportedEncodingException;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/** E-mail de confirmation d'un rendez-vous. Inactif tant que MAIL_USERNAME et MAIL_PASSWORD sont vides. */
@Service
public class EmailRendezVousService {

    private static final Logger log = LoggerFactory.getLogger(EmailRendezVousService.class);
    private static final DateTimeFormatter JOUR = DateTimeFormatter.ofPattern("EEEE d MMMM yyyy", Locale.FRENCH);

    private final JavaMailSender sender;
    private final String expediteur;
    private final boolean actif;
    private final String redirection;
    private final String site;

    public EmailRendezVousService(JavaMailSender sender,
                                  @Value("${spring.mail.username:}") String expediteur,
                                  @Value("${spring.mail.password:}") String motDePasse,
                                  @Value("${notification.mail.redirection:}") String redirection,
                                  @Value("${notification.mail.site:http://localhost:4200}") String site) {
        this.sender = sender;
        this.expediteur = expediteur;
        this.actif = !expediteur.isBlank() && !motDePasse.isBlank();
        this.redirection = redirection;
        this.site = site;
    }

    /** @throws org.springframework.mail.MailException envoi refuse : RabbitMQ reessaie, puis le message part dans la DLQ */
    public void envoyer(EmailRendezVousEvent rdv) {
        if (!actif) {
            log.info("E-mail du rendez-vous {} non envoye : MAIL_USERNAME et MAIL_PASSWORD ne sont pas definis", rdv.rendezVousId());
            return;
        }
        if (rdv.email() == null || rdv.email().isBlank()) {
            log.warn("E-mail du rendez-vous {} non envoye : patient sans adresse", rdv.rendezVousId());
            return;
        }
        MimeMessage message = sender.createMimeMessage();
        try {
            MimeMessageHelper helper = new MimeMessageHelper(message, "UTF-8");
            helper.setFrom(expediteur, "SANTÉA");
            helper.setTo(redirection.isBlank() ? rdv.email() : redirection);
            helper.setSubject("Votre rendez-vous est confirmé");
            helper.setText(texte(rdv));
        } catch (MessagingException | UnsupportedEncodingException e) {
            throw new MailPreparationException(e);
        }
        sender.send(message);
        log.info("E-mail de confirmation envoye pour le rendez-vous {}", rdv.rendezVousId());
    }

    private String texte(EmailRendezVousEvent rdv) {
        String prenom = rdv.prenom() == null || rdv.prenom().isBlank() ? "" : " " + rdv.prenom();
        return "Bonjour" + prenom + ",\n\n"
                + "Votre rendez-vous avec votre " + (rdv.nutrition() ? "nutritionniste" : "médecin") + " est confirmé.\n\n"
                + "Date : " + rdv.dateRendezVous().format(JOUR) + "\n"
                + "Heure : " + rdv.heureDebut() + "\n\n"
                + "Pour le consulter ou l'annuler : " + site + (rdv.nutrition() ? "/patient/rendez-vous/nutrition" : "/patient/rendez-vous") + "\n\n"
                + "L'équipe SANTÉA\n"
                + "Message automatique, merci de ne pas y répondre.\n";
    }
}
