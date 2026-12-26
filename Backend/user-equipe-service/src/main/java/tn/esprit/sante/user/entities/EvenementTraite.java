package tn.esprit.sante.user.entities;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

/** Evenements RabbitMQ deja traites : evite les traitements en double (idempotence). */
@Document(collection = "evenements_traites")
public class EvenementTraite {

    @Id
    private String eventId;
    private String type;
    private LocalDateTime dateTraitement;

    public EvenementTraite() { }

    public EvenementTraite(String eventId, String type, LocalDateTime dateTraitement) {
        this.eventId = eventId;
        this.type = type;
        this.dateTraitement = dateTraitement;
    }

    public String getEventId() { return eventId; }
    public String getType() { return type; }
    public LocalDateTime getDateTraitement() { return dateTraitement; }
}
