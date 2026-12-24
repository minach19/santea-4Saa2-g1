package tn.esprit.sante.analyse.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Reglages Firebase, lus dans le fichier firebase.properties du dossier .santea de l'utilisateur (hors de Git).
 * compteService : chemin du fichier JSON prive. Les autres valeurs sont publiques et envoyees au navigateur.
 */
@ConfigurationProperties("firebase")
public record FirebaseProperties(
        @DefaultValue("") String compteService,
        @DefaultValue("") String apiKey,
        @DefaultValue("") String projectId,
        @DefaultValue("") String messagingSenderId,
        @DefaultValue("") String appId,
        @DefaultValue("") String vapidKey) {

    public boolean completes() {
        return !(compteService.isBlank() || apiKey.isBlank() || projectId.isBlank()
                || messagingSenderId.isBlank() || appId.isBlank() || vapidKey.isBlank());
    }
}
