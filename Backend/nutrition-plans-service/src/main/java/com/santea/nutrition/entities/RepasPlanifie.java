
package com.santea.nutrition.entities;

import com.santea.nutrition.enums.TypeRepas;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalTime;

@Entity
@Table(name = "repas_planifie")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class RepasPlanifie {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String nomRepas;

    @Enumerated(EnumType.STRING)
    private TypeRepas typeRepas;

    @Column(length = 2000)
    private String description;

    private Integer caloriesEstimees;

    private LocalTime heurePrevue;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "plan_id", nullable = false)
    private PlanNutritionnel plan;
}
