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
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

import java.time.LocalDateTime;

/**
 * Adaptation d'un programme sportif au regime alimentaire du patient (plan lu dans Nutrition).
 * Une seule par programme, remplacee a chaque nouveau plan ou modification. Les seances du coach
 * ne sont jamais modifiees : l'adaptation est une consigne affichee a cote du programme.
 */
@Entity
@Table(name = "adaptation_regime")
@Getter
@Setter
@NoArgsConstructor
@ToString
public class AdaptationRegime {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Le programme adapte ; supprime avec lui. */
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "programme_id", nullable = false, unique = true)
    @OnDelete(action = OnDeleteAction.CASCADE)
    @ToString.Exclude
    private ProgrammeSportif programme;

    /** Identifiants externes (Nutrition, User Service) : pas de cle etrangere. */
    @Column(name = "plan_nutritionnel_id", nullable = false)
    private Long planNutritionnelId;

    @Column(name = "nutritionniste_id")
    private Long nutritionnisteId;

    @Column(name = "titre_plan", length = 150)
    private String titrePlan;

    @Column(name = "objectif_nutritionnel", length = 255)
    private String objectifNutritionnel;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private CategorieRegime categorie;

    /** Somme des calories estimees des repas du plan ; null si aucun repas ne les indique. */
    @Column(name = "calories_journalieres")
    private Integer caloriesJournalieres;

    @Enumerated(EnumType.STRING)
    @Column(name = "intensite_conseillee", nullable = false, length = 20)
    private IntensiteSeance intensiteConseillee;

    @Column(name = "seances_par_semaine", nullable = false)
    private Integer seancesParSemaine;

    @Column(nullable = false, length = 1000)
    private String recommandation;

    @Column(name = "date_adaptation", nullable = false)
    private LocalDateTime dateAdaptation;

    /** Ce qui a declenche l'adaptation : plan cree, plan modifie, programme cree ou modifie. */
    @Column(nullable = false, length = 30)
    private String origine;

    @Column(name = "email_envoye", nullable = false)
    private boolean emailEnvoye;

    @Column(name = "email_destinataire", length = 255)
    private String emailDestinataire;
}
