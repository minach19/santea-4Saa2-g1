
package com.santea.nutrition.entities;

import com.santea.nutrition.enums.StatutPlan;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "plan_nutritionnel")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class PlanNutritionnel {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long patientId;

    private Long nutritionistId;

    private String titre;

    @Column(length = 2000)
    private String description;

    private LocalDate dateDebut;

    private LocalDate dateFin;

    private String objectifNutritionnel;

    @Enumerated(EnumType.STRING)
    private StatutPlan statut = StatutPlan.BROUILLON;

    @OneToMany(mappedBy = "plan",
            cascade = CascadeType.ALL,
            orphanRemoval = true)
    private List<RepasPlanifie> repas = new ArrayList<>();
}
