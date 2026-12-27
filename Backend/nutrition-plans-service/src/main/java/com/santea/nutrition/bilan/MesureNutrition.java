package com.santea.nutrition.bilan;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

/** Copie locale des calories et du poids saisis dans la sante quotidienne, recue par RabbitMQ. */
@Entity
@Table(name = "mesure_nutrition", indexes = @Index(name = "idx_mesure_patient", columnList = "patient_id"))
@Getter
@NoArgsConstructor
public class MesureNutrition {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "patient_id", nullable = false)
    private Long patientId;

    @Column(nullable = false)
    private LocalDate date;

    private Integer calories;

    private Double poids;

    public MesureNutrition(Long patientId, LocalDate date, Integer calories, Double poids) {
        this.patientId = patientId;
        this.date = date;
        this.calories = calories;
        this.poids = poids;
    }
}
