package com.santea.servicesantequotidienne.vigilance;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

/** Dernier niveau calcule pour un patient et derniere alerte envoyee : evite de prevenir deux fois pour la meme chose. */
@Entity
@Table(name = "suivi_vigilance")
@Data
@NoArgsConstructor
public class SuiviVigilance {

    @Id
    @Column(name = "user_id")
    private Long userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private NiveauVigilance niveau = NiveauVigilance.STABLE;

    @Enumerated(EnumType.STRING)
    @Column(name = "niveau_alerte", length = 20)
    private NiveauVigilance niveauAlerte;

    @Column(name = "date_alerte")
    private LocalDate dateAlerte;

    public SuiviVigilance(Long userId) { this.userId = userId; }
}
