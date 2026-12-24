
package com.santea.appointment.dto;

import com.santea.appointment.model.Consultation;
import com.santea.appointment.model.RendezVous;

public class RendezVousResponse {

    private RendezVous rendezVous;
    private Consultation consultation;

    public RendezVousResponse() {
    }

    public RendezVousResponse(RendezVous rendezVous,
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
