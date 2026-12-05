package tn.esprit.sante.analyse.entities;

import jakarta.persistence.*;

@Entity
@Table(name = "analyse")
public class Analyse {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String nom;
    private String description;
    private String unite;

    public Analyse() { }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getNom() { return nom; }
    public void setNom(String nom) { this.nom = nom; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getUnite() { return unite; }
    public void setUnite(String unite) { this.unite = unite; }
}
