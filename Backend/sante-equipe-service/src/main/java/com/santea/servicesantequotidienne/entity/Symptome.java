
package com.santea.servicesantequotidienne.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "symptomes_list")
public class Symptome {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "nom_symptome", nullable = false, unique = true)
    private String nomSymptome;

    @Column(columnDefinition = "TEXT")
    private String description;

    public Symptome() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getNomSymptome() {
        return nomSymptome;
    }

    public void setNomSymptome(String nomSymptome) {
        this.nomSymptome = nomSymptome;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }
}
