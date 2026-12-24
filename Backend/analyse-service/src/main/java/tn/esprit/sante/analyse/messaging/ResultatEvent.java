package tn.esprit.sante.analyse.messaging;

import tn.esprit.sante.analyse.entities.ResultatAnalyse;

import java.util.UUID;

/** Message publie quand un resultat est cree ou modifie. eventId permet d'ignorer un message recu deux fois. */
public record ResultatEvent(String eventId, Type type, Long resultatId, Long userId, String analyse) {

    public enum Type {
        CREE("analyse.resultat.cree"), MODIFIE("analyse.resultat.modifie");

        private final String routingKey;

        Type(String routingKey) { this.routingKey = routingKey; }

        public String routingKey() { return routingKey; }
    }

    public static ResultatEvent de(Type type, ResultatAnalyse r) {
        return new ResultatEvent(UUID.randomUUID().toString(), type, r.getId(), r.getUserId(), r.getAnalyse().getNom());
    }
}
