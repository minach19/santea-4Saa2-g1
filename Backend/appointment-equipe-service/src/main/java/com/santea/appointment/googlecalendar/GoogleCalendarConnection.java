package com.santea.appointment.googlecalendar;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "google_calendar_connections")
public class GoogleCalendarConnection {

    @Id
    private Long patientId;

    private String refreshTokenCiphertext;
    private Instant connectedAt;

    protected GoogleCalendarConnection() {
    }

    public GoogleCalendarConnection(
            Long patientId,
            String refreshTokenCiphertext,
            Instant connectedAt
    ) {
        this.patientId = patientId;
        this.refreshTokenCiphertext = refreshTokenCiphertext;
        this.connectedAt = connectedAt;
    }

    public Long getPatientId() {
        return patientId;
    }

    public String getRefreshTokenCiphertext() {
        return refreshTokenCiphertext;
    }

    public Instant getConnectedAt() {
        return connectedAt;
    }

    public void setRefreshTokenCiphertext(String refreshTokenCiphertext) {
        this.refreshTokenCiphertext = refreshTokenCiphertext;
    }

    public void setConnectedAt(Instant connectedAt) {
        this.connectedAt = connectedAt;
    }
}
