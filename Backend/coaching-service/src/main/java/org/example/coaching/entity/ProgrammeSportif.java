package org.example.coaching.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * Programme sportif d'un patient, suivi par un coach. Un programme contient 0..* seances.
 * patientId et coachId sont des identifiants externes (User Service) : pas d'entite Patient ni Coach.
 */
@Entity
@Table(name = "programme")
@Getter
@Setter
@NoArgsConstructor
@ToString
public class ProgrammeSportif {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Identifiant du patient, gere par User Service (pas de cle etrangere). */
    @Column(name = "patient_id", nullable = false)
    private Long patientId;

    /** Identifiant du coach, gere par User Service (pas de cle etrangere). */
    @Column(name = "coach_id", nullable = false)
    private Long coachId;

    @Column(nullable = false, length = 150)
    private String titre;

    @Column(length = 1000)
    private String description;

    @Column(name = "objectif_sportif", nullable = false, length = 255)
    private String objectifSportif;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private NiveauProgramme niveau;

    @Column(name = "date_debut", nullable = false)
    private LocalDate dateDebut;

    /** Facultative ; si renseignee, egale ou posterieure a dateDebut. */
    @Column(name = "date_fin")
    private LocalDate dateFin;

    @Column(name = "duree_semaines", nullable = false)
    private Integer dureeSemaines;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private StatutProgramme statut;

    /** Cote inverse de la relation : la cle etrangere est dans la table seance. */
    @OneToMany(mappedBy = "programme", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("datePrevue ASC")
    @ToString.Exclude
    private List<Seance> seances = new ArrayList<>();

    /** Ajoute une seance en maintenant les deux cotes de la relation. */
    public void addSeance(Seance seance) {
        seances.add(seance);
        seance.setProgramme(this);
    }

    /** Retire une seance en maintenant les deux cotes de la relation. */
    public void removeSeance(Seance seance) {
        seances.remove(seance);
        seance.setProgramme(null);
    }
}
