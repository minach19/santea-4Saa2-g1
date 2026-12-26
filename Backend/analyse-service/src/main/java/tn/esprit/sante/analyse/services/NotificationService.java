package tn.esprit.sante.analyse.services;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.sante.analyse.entities.AppareilPush;
import tn.esprit.sante.analyse.entities.Notification;
import tn.esprit.sante.analyse.messaging.NotificationEvent;
import tn.esprit.sante.analyse.messaging.ResultatEvent;
import tn.esprit.sante.analyse.repositories.AppareilPushRepository;
import tn.esprit.sante.analyse.repositories.NotificationRepository;
import tn.esprit.sante.analyse.repositories.ResultatAnalyseRepository;

import java.util.List;

@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final NotificationRepository notifications;
    private final AppareilPushRepository appareils;
    private final ResultatAnalyseRepository resultats;
    private final FirebaseService firebase;

    public NotificationService(NotificationRepository notifications, AppareilPushRepository appareils,
                               ResultatAnalyseRepository resultats, FirebaseService firebase) {
        this.notifications = notifications;
        this.appareils = appareils;
        this.resultats = resultats;
        this.firebase = firebase;
    }

    /** Appelee par le consommateur RabbitMQ : enregistre la notification puis envoie le push. */
    public void traiter(ResultatEvent event) {
        if (notifications.existsByEventId(event.eventId())) return;     // message deja traite
        if (!resultats.existsById(event.resultatId())) return;          // resultat supprime entre-temps
        boolean nouveau = event.type() == ResultatEvent.Type.CREE;
        enregistrer(new Notification(event.eventId(), event.userId(), event.resultatId(),
                nouveau ? "Nouveau résultat d'analyse" : "Résultat d'analyse mis à jour",
                event.analyse() + (nouveau ? " : votre résultat est disponible." : " : votre résultat a été modifié.")));
    }

    /** Evenement d'un autre module : rendez-vous, sante quotidienne, symptomes, nutrition, coaching ou pharmacie. */
    public void traiter(NotificationEvent event) { traiter(event, null); }

    /** @param parametres parametres de la page a ouvrir, deja encodes (255 caracteres au plus), ou null */
    public void traiter(NotificationEvent event, String parametres) {
        if (notifications.existsByEventId(event.eventId())) return;     // message deja traite
        enregistrer(new Notification(event.eventId(), event.userId(), event.module(), court(event.titre()), court(event.message()),
                parametres == null || parametres.length() > 255 ? null : parametres));
    }

    private void enregistrer(Notification notification) {
        Notification n = notifications.save(notification);
        log.info("Notification {} creee pour l'utilisateur {}", n.getId(), n.getUserId());
        firebase.envoyer(n);
    }

    /** Les colonnes acceptent 255 caracteres. */
    private static String court(String texte) {
        return texte == null || texte.length() <= 255 ? texte : texte.substring(0, 254) + "…";
    }

    public List<Notification> lister(Long userId) {
        return notifications.findTop30ByUserIdOrderByIdDesc(userId);
    }

    /** @param id une notification, ou null pour toutes */
    @Transactional
    public void marquerLues(Long userId, Long id) {
        notifications.marquerLues(userId, id);
    }

    /** Un navigateur n'appartient qu'au dernier compte connecte. */
    @Transactional
    public void abonner(Long userId, String jeton) {
        AppareilPush appareil = appareils.findByJeton(jeton).orElseGet(() -> new AppareilPush(jeton, userId));
        appareil.setUserId(userId);
        appareils.save(appareil);
    }

    @Transactional
    public void desabonner(Long userId, String jeton) {
        appareils.findByJeton(jeton).filter(a -> a.getUserId().equals(userId)).ifPresent(appareils::delete);
    }
}
