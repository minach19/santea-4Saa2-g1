package com.santea.appointment.dto;

import com.santea.appointment.model.RendezVous;
import com.santea.appointment.model.Consultation;

public class RendezVousDetailsResponse {

    private RendezVous rendezVous;
    private Consultation consultation;

    public RendezVousDetailsResponse() {
    }

    public RendezVousDetailsResponse(
            RendezVous rendezVous,
            Consultation consultation) {
        this.rendezVous = rendezVous;
        this.consultation = consultation;
    }

    public RendezVous getRendezVous() {
        return rendezVous;
    }

    public void setRendezVous(RendezVous rendezVous) {
        this.rendezVous = rendezVous;
    }

    public Consultation getConsultation() {
        return consultation;
    }

    public void setConsultation(Consultation consultation) {
        this.consultation = consultation;
    }
}