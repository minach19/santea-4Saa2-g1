package com.santea.servicesantequotidienne.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Entity
@Table(name = "journee_sante")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class JourneeSante {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false)
    private LocalDate date;

    private Float poids;
    private Float taille;
    private Float imc;

    @Column(name = "tension_systolique")
    private Integer tensionSystolique;

    @Column(name = "tension_diastolique")
    private Integer tensionDiastolique;

    private Integer step;

    private String sommeil;

    @Column(name = "activite_physique")
    private String activitePhysique;

    @Column(name = "eau_bue")
    private Integer eauBue;

    private Integer calories;
    private String stress;
    private String humeur;
    private String alimentation;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @OneToMany(mappedBy = "journeeSante", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<SymptomeQuotidien> symptomesQuotidiens;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
    }
}