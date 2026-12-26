package com.santea.servicesantequotidienne.messaging;

import java.util.UUID;

/** Message lu par le module notifications (analyse-service). module : SANTE, SYMPTOMES, VIGILANCE ou NUTRITION. */
public record NotificationEvent(String eventId, Long userId, String module, String titre, String message) {

    public static NotificationEvent de(Long userId, String module, String titre, String message) {
        return new NotificationEvent(UUID.randomUUID().toString(), userId, module, titre, message);
    }
}
