package tn.esprit.sante.analyse.entities;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Navigateur d'un utilisateur qui a accepte les notifications Firebase. */
@Entity
@Table(name = "appareil_push")
public class AppareilPush {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 512)
    private String jeton;

    @Column(nullable = false)
    private Long userId;

    public AppareilPush() { }

    public AppareilPush(String jeton, Long userId) {
        this.jeton = jeton;
        this.userId = userId;
    }

    public Long getId() { return id; }
    public String getJeton() { return jeton; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
}
