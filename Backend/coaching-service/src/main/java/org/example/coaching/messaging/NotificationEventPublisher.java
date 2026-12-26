package org.example.coaching.messaging;

import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageBuilder;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.UUID;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/**
 * Previent le patient (module notifications) quand son coach cree ou modifie un programme,
 * ajoute des seances ou en deplace une.
 * Reglage separe de coaching.rabbitmq.enabled, qui commande les echanges et les e-mails avec Nutrition.
 * Envoi apres validation et en arriere-plan : un echec perd la notification, jamais le programme.
 * Ni le contenu du programme ni celui des seances ne sont transmis, seulement les dates : le message peut s'afficher sur l'ecran du telephone.
 */
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "coaching.notifications.enabled", havingValue = "true")
public class NotificationEventPublisher {

    /** Exchange et cle attendus par analyse-service, qui declare l'exchange et la file. */
    static final String EXCHANGE = "notification.exchange";
    static final String CLE = "notification.coaching";
    private static final String MODULE = "COACHING";
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy 'à' HH:mm");

    private final RabbitTemplate rabbitTemplate;
    private final JsonMapper jsonMapper;
    private final ExecutorService arrierePlan =
            new ThreadPoolExecutor(1, 1, 0, TimeUnit.SECONDS, new ArrayBlockingQueue<>(100));

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void programmeCree(ProgrammeCree programme) {
        publier(programme.patientId(), "Nouveau programme sportif", "Votre coach vous a préparé un programme sportif.");
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void programmeModifie(ProgrammeModifie programme) {
        publier(programme.patientId(), "Programme sportif mis à jour", "Votre coach a modifié votre programme sportif.");
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void seancesAjoutees(SeancesAjoutees seances) {
        String premiere = date(seances.premiere());
        if (seances.nombre() == 1) {
            publier(seances.patientId(), "Nouvelle séance de sport", "Votre coach a ajouté une séance le " + premiere + ".");
        } else {
            publier(seances.patientId(), "Nouvelles séances de sport",
                    "Votre coach a ajouté " + seances.nombre() + " séances. La première est le " + premiere + ".");
        }
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void seanceDeplacee(SeanceDeplacee seance) {
        publier(seance.patientId(), "Séance de sport déplacée",
                "Votre séance est maintenant prévue le " + date(seance.nouvelleDate()) + ".");
    }

    private static String date(LocalDateTime date) {
        return DATE.format(date);
    }

    private void publier(Long patientId, String titre, String texte) {
        NotificationEvent event = new NotificationEvent(UUID.randomUUID().toString(), patientId, MODULE, titre, texte);
        try {
            arrierePlan.execute(() -> envoyer(event));
        } catch (RejectedExecutionException e) {
            log.warn("Notification perdue, trop d'envois en attente : eventId={}", event.eventId());
        }
    }

    private void envoyer(NotificationEvent event) {
        try {
            Message message = MessageBuilder.withBody(jsonMapper.writeValueAsString(event).getBytes(StandardCharsets.UTF_8))
                    .setContentType(MessageProperties.CONTENT_TYPE_TEXT_PLAIN)
                    .setContentEncoding(StandardCharsets.UTF_8.name())
                    .build();
            rabbitTemplate.send(EXCHANGE, CLE, message);
        } catch (RuntimeException e) {
            log.warn("Notification non envoyee : eventId={} ({})", event.eventId(), e.getClass().getSimpleName());
        }
    }

    @PreDestroy
    void arreter() throws InterruptedException {
        arrierePlan.shutdown();
        arrierePlan.awaitTermination(5, TimeUnit.SECONDS);
    }
}
