
package com.santea.appointment.model;

import com.santea.appointment.enums.StatusRendezVous;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.Transient;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "rendezvous")
public class RendezVous {

    @Id
    private String id;

    private String patientId;
    private String doctorId;
    private String dateRendezVous;
    private String heureDebut;
    private String motif;
    private StatusRendezVous status;
    private String nutritionistId;
    private String googleCalendarEventId;
    @Transient
    private boolean googleCalendarSyncFailed;

    public RendezVous() {
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getPatientId() {
        return patientId;
    }

    public void setPatientId(String patientId) {
        this.patientId = patientId;
    }

    public String getDoctorId() {
        return doctorId;
    }

    public void setDoctorId(String doctorId) {
        this.doctorId = doctorId;
    }

    public String getDateRendezVous() {
        return dateRendezVous;
    }

    public void setDateRendezVous(String dateRendezVous) {
        this.dateRendezVous = dateRendezVous;
    }

    public String getHeureDebut() {
        return heureDebut;
    }

    public void setHeureDebut(String heureDebut) {
        this.heureDebut = heureDebut;
    }

    public String getMotif() {
        return motif;
    }

    public void setMotif(String motif) {
        this.motif = motif;
    }

    public StatusRendezVous getStatus() {
        return status;
    }

    public void setStatus(StatusRendezVous status) {
        this.status = status;
    }


    public String getNutritionistId() {
        return nutritionistId;
    }

    public void setNutritionistId(String nutritionistId) {
        this.nutritionistId = nutritionistId;
    }

    public String getGoogleCalendarEventId() {
        return googleCalendarEventId;
    }

    public void setGoogleCalendarEventId(String googleCalendarEventId) {
        this.googleCalendarEventId = googleCalendarEventId;
    }

    public boolean isGoogleCalendarSyncFailed() {
        return googleCalendarSyncFailed;
    }

    public void setGoogleCalendarSyncFailed(boolean googleCalendarSyncFailed) {
        this.googleCalendarSyncFailed = googleCalendarSyncFailed;
    }
}
