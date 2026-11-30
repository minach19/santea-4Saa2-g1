package tn.esprit.sante.analyse.entities;

import jakarta.persistence.*;

import java.time.LocalDate;

@Entity
@Table(name = "resultat_analyse")
public class ResultatAnalyse {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Double valeur;
    private LocalDate dateResultat;
    private String commentaire;

    /** Id de l'utilisateur (appartient a user-service) : simple colonne, pas de cle etrangere ni de relation JPA. */
    @Column(nullable = false)
    private Long userId;

    @ManyToOne(optional = false)
    @JoinColumn(name = "analyse_id")
    private Analyse analyse;

    public ResultatAnalyse() { }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Double getValeur() { return valeur; }
    public void setValeur(Double valeur) { this.valeur = valeur; }

    public LocalDate getDateResultat() { return dateResultat; }
    public void setDateResultat(LocalDate dateResultat) { this.dateResultat = dateResultat; }

    public String getCommentaire() { return commentaire; }
    public void setCommentaire(String commentaire) { this.commentaire = commentaire; }

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public Analyse getAnalyse() { return analyse; }
    public void setAnalyse(Analyse analyse) { this.analyse = analyse; }
}
