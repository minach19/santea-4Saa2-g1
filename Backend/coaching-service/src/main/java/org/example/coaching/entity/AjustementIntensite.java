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
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

import java.time.LocalDateTime;

/**
 * Trace d'un ajustement automatique de l'intensite des seances a venir d'un programme,
 * decide a partir de l'effort ressenti (RPE) note sur les deux dernieres seances realisees.
 */
@Entity
@Table(name = "ajustement_intensite")
@Getter
@Setter
@NoArgsConstructor
@ToString
public class AjustementIntensite {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Programme ajuste ; ses ajustements sont supprimes avec lui. */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "programme_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    @ToString.Exclude
    private ProgrammeSportif programme;

    @Column(name = "date_ajustement", nullable = false)
    private LocalDateTime dateAjustement;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private SensAjustement sens;

    /** RPE des deux seances qui ont declenche l'ajustement (avant-derniere, derniere). */
    @Column(name = "rpe_precedent", nullable = false)
    private Integer rpePrecedent;

    @Column(name = "rpe_dernier", nullable = false)
    private Integer rpeDernier;

    /** Date prevue de la derniere seance evaluee : les ajustements suivants ne regardent que les seances d'apres. */
    @Column(name = "date_derniere_seance_evaluee", nullable = false)
    private LocalDateTime dateDerniereSeanceEvaluee;

    @Column(name = "seances_modifiees", nullable = false)
    private Integer seancesModifiees;

    @Column(nullable = false, length = 500)
    private String motif;
}
