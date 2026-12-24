package tn.esprit.sante.analyse.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import tn.esprit.sante.analyse.config.FirebaseProperties;

/** Reglages publics dont le navigateur a besoin pour s'abonner. Jamais le compte de service. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record PushConfig(boolean actif, String apiKey, String projectId, String messagingSenderId, String appId, String vapidKey) {

    public static PushConfig inactive() {
        return new PushConfig(false, null, null, null, null, null);
    }

    public static PushConfig de(FirebaseProperties p) {
        return new PushConfig(true, p.apiKey(), p.projectId(), p.messagingSenderId(), p.appId(), p.vapidKey());
    }
}
