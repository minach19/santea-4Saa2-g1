package org.example.coaching.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;

import java.time.LocalDateTime;

/**
 * Seance d'entrainement. Chaque seance appartient a un seul programme sportif.
 */
@Entity
@Table(name = "seance")
@Getter
@Setter
@NoArgsConstructor
@ToString
public class Seance {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String titre;

    @Column(length = 1000)
    private String description;

    /** Date et heure prevues de la seance. */
    @Column(name = "date_prevue", nullable = false)
    private LocalDateTime datePrevue;

    /** Duree de la seance, en minutes. */
    @Column(nullable = false)
    private Integer duree;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private IntensiteSeance intensite;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private StatutSeance statut = StatutSeance.PLANIFIEE;

    /**
     * Effort ressenti par le patient (echelle RPE de 1 a 10), note quand la seance est realisee.
     * Null tant que la seance n'est pas realisee ou si le ressenti n'a pas ete note.
     */
    @Column
    private Integer rpe;

    /** Cote proprietaire de la relation : colonne programme_id (cle etrangere). */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "programme_id", nullable = false)
    @ToString.Exclude
    private ProgrammeSportif programme;
}
