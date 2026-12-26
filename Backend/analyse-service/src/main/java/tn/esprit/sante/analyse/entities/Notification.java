package tn.esprit.sante.analyse.entities;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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
    /** null pour les notifications d'analyses creees avant l'ajout des autres modules. */
    @Enumerated(EnumType.STRING)
    @Column(columnDefinition = "varchar(30)")
    private ModuleNotification module;

    @Column(nullable = false)
    private String titre;
    @Column(nullable = false)
    private String message;
    @Column(nullable = false)
    private boolean lue;
    @Column(nullable = false)
    private LocalDateTime dateCreation;

    public Notification() { }

    /** Notification d'un resultat d'analyse. */
    public Notification(String eventId, Long userId, Long resultatId, String titre, String message) {
        this(eventId, userId, ModuleNotification.ANALYSES, titre, message);
        this.resultatId = resultatId;
    }

    public Notification(String eventId, Long userId, ModuleNotification module, String titre, String message) {
        this.eventId = eventId;
        this.userId = userId;
        this.module = module;
        this.titre = titre;
        this.message = message;
        this.dateCreation = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public String getEventId() { return eventId; }
    public Long getUserId() { return userId; }
    public Long getResultatId() { return resultatId; }
    public ModuleNotification getModule() { return module == null ? ModuleNotification.ANALYSES : module; }
    /** Page du site a ouvrir quand le patient clique sur la notification. */
    public String getLien() { return resultatId == null ? getModule().page() : getModule().page() + "/" + resultatId; }
    public String getTitre() { return titre; }
    public String getMessage() { return message; }
    public boolean isLue() { return lue; }
    public LocalDateTime getDateCreation() { return dateCreation; }
}
