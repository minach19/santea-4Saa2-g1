package tn.esprit.sante.analyse.entities;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

/** Notification affichee dans la cloche du site. */
@Entity
@Table(name = "notification", indexes = @Index(name = "idx_notification_user", columnList = "userId"))
public class Notification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Identifiant du message RabbitMQ : unique, un message recu deux fois ne cree qu'une notification. */
    @JsonIgnore
    @Column(nullable = false, unique = true, length = 36)
    private String eventId;

    @Column(nullable = false)
    private Long userId;
    private Long resultatId;
    @Column(nullable = false)
    private String titre;
    @Column(nullable = false)
    private String message;
    @Column(nullable = false)
    private boolean lue;
    @Column(nullable = false)
    private LocalDateTime dateCreation;

    public Notification() { }

    public Notification(String eventId, Long userId, Long resultatId, String titre, String message) {
        this.eventId = eventId;
        this.userId = userId;
        this.resultatId = resultatId;
        this.titre = titre;
        this.message = message;
        this.dateCreation = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public String getEventId() { return eventId; }
    public Long getUserId() { return userId; }
    public Long getResultatId() { return resultatId; }
    public String getTitre() { return titre; }
    public String getMessage() { return message; }
    public boolean isLue() { return lue; }
    public LocalDateTime getDateCreation() { return dateCreation; }
}
