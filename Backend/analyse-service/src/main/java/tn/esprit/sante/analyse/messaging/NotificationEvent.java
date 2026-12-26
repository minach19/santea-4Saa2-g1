package tn.esprit.sante.analyse.messaging;

import tn.esprit.sante.analyse.entities.ModuleNotification;

/** Message commun des autres modules (sante quotidienne, symptomes, nutrition). eventId permet d'ignorer un message recu deux fois. */
public record NotificationEvent(String eventId, Long userId, ModuleNotification module, String titre, String message) {}
