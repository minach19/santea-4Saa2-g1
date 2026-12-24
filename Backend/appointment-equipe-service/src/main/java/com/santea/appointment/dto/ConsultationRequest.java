
package com.santea.appointment.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public class ConsultationRequest {

    @NotBlank(message = "L'identifiant du rendez-vous est obligatoire")
    private String rendezVousId;

    @NotBlank(message = "Le diagnostic est obligatoire")
    private String diagnostic;

    private String observations;

    private String recommandations;

    @NotBlank(message = "La date de consultation est obligatoire")
    private String dateConsultation;

    @NotNull(message = "La durée est obligatoire")
    @Positive(message = "La durée doit être positive")
    private Integer duree;

    public ConsultationRequest() {
    }

    public String getRendezVousId() {
        return rendezVousId;
    }

    public void setRendezVousId(String rendezVousId) {
        this.rendezVousId = rendezVousId;
    }

    public String getDiagnostic() {
        return diagnostic;
    }

    public void setDiagnostic(String diagnostic) {
        this.diagnostic = diagnostic;
    }

    public String getObservations() {
        return observations;
    }

    public void setObservations(String observations) {
        this.observations = observations;
    }

    public String getRecommandations() {
        return recommandations;
    }

    public void setRecommandations(String recommandations) {
        this.recommandations = recommandations;
    }

    public String getDateConsultation() {
        return dateConsultation;
    }

    public void setDateConsultation(String dateConsultation) {
        this.dateConsultation = dateConsultation;
    }

    public Integer getDuree() {
        return duree;
    }

    public void setDuree(Integer duree) {
        this.duree = duree;
    }
}
