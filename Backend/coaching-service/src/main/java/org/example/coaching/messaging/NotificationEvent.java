package org.example.coaching.messaging;

/** Message lu par le module notifications (analyse-service), qui l'affiche dans la cloche du patient. */
public record NotificationEvent(String eventId, Long userId, String module, String titre, String message) {
}
