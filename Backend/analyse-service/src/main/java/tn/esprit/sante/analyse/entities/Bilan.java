package tn.esprit.sante.analyse.entities;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/** Bilan des analyses d'un patient, calcule en arriere-plan : EN_ATTENTE -> TERMINE (ou ECHEC). */
@Entity
@Table(name = "bilan")
public class Bilan {

    public enum Statut { EN_ATTENTE, TERMINE, ECHEC }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Statut statut = Statut.EN_ATTENTE;

    @Column(nullable = false)
    private LocalDateTime dateDemande = LocalDateTime.now();

    private LocalDateTime dateFin;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "bilan_ligne", joinColumns = @JoinColumn(name = "bilan_id"))
    @OrderColumn(name = "position")
    private List<LigneBilan> lignes = new ArrayList<>();

    protected Bilan() { }

    public Bilan(Long userId) { this.userId = userId; }

    public void terminer(List<LigneBilan> resultat) {
        lignes.clear();
        lignes.addAll(resultat);
        fin(Statut.TERMINE);
    }

    public void echouer() { fin(Statut.ECHEC); }

    private void fin(Statut nouveau) {
        statut = nouveau;
        dateFin = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public Statut getStatut() { return statut; }
    public LocalDateTime getDateDemande() { return dateDemande; }
    public LocalDateTime getDateFin() { return dateFin; }
    public List<LigneBilan> getLignes() { return lignes; }
}
