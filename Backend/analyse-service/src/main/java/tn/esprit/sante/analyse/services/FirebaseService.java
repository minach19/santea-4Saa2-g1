package tn.esprit.sante.analyse.services;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.FirebaseMessagingException;
import com.google.firebase.messaging.Message;
import com.google.firebase.messaging.MessagingErrorCode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import tn.esprit.sante.analyse.config.FirebaseProperties;
import tn.esprit.sante.analyse.dto.PushConfig;
import tn.esprit.sante.analyse.entities.AppareilPush;
import tn.esprit.sante.analyse.entities.Notification;
import tn.esprit.sante.analyse.repositories.AppareilPushRepository;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;

/** Envoi des notifications push (Firebase Cloud Messaging). Sans cles, le service reste inactif et le reste fonctionne. */
@Service
public class FirebaseService {

    private static final Logger log = LoggerFactory.getLogger(FirebaseService.class);

    /** Texte volontairement neutre : il passe par Google et s'affiche sur l'ecran du patient. */
    private static final String TEXTE_PUSH = "Ouvrez SANTEA pour le consulter.";

    private final FirebaseProperties proprietes;
    private final AppareilPushRepository appareils;
    private final FirebaseMessaging messaging;

    public FirebaseService(FirebaseProperties proprietes, AppareilPushRepository appareils) {
        this.proprietes = proprietes;
        this.appareils = appareils;
        this.messaging = connecter(proprietes);
    }

    public PushConfig config() {
        return messaging == null ? PushConfig.inactive() : PushConfig.de(proprietes);
    }

    /** Ne leve jamais d'exception : la notification reste visible dans la cloche meme si Firebase echoue. */
    public void envoyer(Notification n) {
        if (messaging == null) return;
        for (AppareilPush appareil : appareils.findByUserId(n.getUserId())) {
            try {
                messaging.send(Message.builder()
                        .setToken(appareil.getJeton())
                        .putData("titre", n.getTitre())
                        .putData("message", TEXTE_PUSH)
                        .putData("lien", "/patient/resultats/" + n.getResultatId())
                        .build());
            } catch (FirebaseMessagingException e) {
                if (e.getMessagingErrorCode() == MessagingErrorCode.UNREGISTERED) {
                    appareils.deleteById(appareil.getId()); // navigateur desabonne
                } else {
                    log.warn("Push Firebase refuse ({}) : {}", e.getMessagingErrorCode(), e.getMessage());
                }
            }
        }
    }

    private static FirebaseMessaging connecter(FirebaseProperties p) {
        if (!p.completes()) {
            log.info("Firebase non configure : notifications dans le site uniquement");
            return null;
        }
        try (InputStream json = Files.newInputStream(Path.of(p.compteService()))) {
            FirebaseOptions options = FirebaseOptions.builder()
                    .setCredentials(GoogleCredentials.fromStream(json))
                    .setProjectId(p.projectId())
                    .setConnectTimeout(5000)
                    .setReadTimeout(10000)
                    .build();
            FirebaseApp app = FirebaseApp.getApps().isEmpty() ? FirebaseApp.initializeApp(options) : FirebaseApp.getInstance();
            log.info("Firebase actif pour le projet {}", p.projectId());
            return FirebaseMessaging.getInstance(app);
        } catch (IOException | IllegalArgumentException e) {
            log.error("Firebase inactif, compte de service illisible : {}", e.getMessage());
            return null;
        }
    }
}
