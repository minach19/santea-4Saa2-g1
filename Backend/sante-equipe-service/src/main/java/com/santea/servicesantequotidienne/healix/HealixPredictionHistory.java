package com.santea.servicesantequotidienne.healix;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

@Entity
@Table(name = "healix_prediction_history")
public class HealixPredictionHistory {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "patient_id", nullable = false)
    private Long patientId;

    @Column(name = "selected_symptoms", nullable = false, columnDefinition = "text")
    private String selectedSymptomsJson;

    @Column(name = "prediction_response", nullable = false, columnDefinition = "text")
    private String responseJson;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    protected HealixPredictionHistory() {
    }

    public HealixPredictionHistory(Long patientId, String selectedSymptomsJson, String responseJson) {
        this.patientId = patientId;
        this.selectedSymptomsJson = selectedSymptomsJson;
        this.responseJson = responseJson;
    }

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }

    public Long getId() {
        return id;
    }

    public Long getPatientId() {
        return patientId;
    }

    public String getSelectedSymptomsJson() {
        return selectedSymptomsJson;
    }

    public String getResponseJson() {
        return responseJson;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
