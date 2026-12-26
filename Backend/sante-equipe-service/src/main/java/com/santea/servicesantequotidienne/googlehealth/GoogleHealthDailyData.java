package com.santea.servicesantequotidienne.googlehealth;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "google_health_daily_data", uniqueConstraints = @UniqueConstraint(columnNames = {"patient_id", "date"}))
public class GoogleHealthDailyData {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "patient_id", nullable = false) private Long patientId;
    @Column(nullable = false) private LocalDate date;
    private Integer steps;
    @Column(name = "weight_kg") private Float weightKg;
    @Column(name = "height_cm") private Float heightCm;
    @Column(name = "calories_burned_kcal") private Integer caloriesBurnedKcal;

    protected GoogleHealthDailyData() {}
    public GoogleHealthDailyData(Long patientId, LocalDate date) { this.patientId = patientId; this.date = date; }
    public LocalDate getDate() { return date; }
    public Integer getSteps() { return steps; }
    public Float getWeightKg() { return weightKg; }
    public Float getHeightCm() { return heightCm; }
    public Integer getCaloriesBurnedKcal() { return caloriesBurnedKcal; }
    public void setSteps(Integer value) { steps = value; }
    public void setWeightKg(Float value) { weightKg = value; }
    public void setHeightCm(Float value) { heightCm = value; }
    public void setCaloriesBurnedKcal(Integer value) { caloriesBurnedKcal = value; }
}
