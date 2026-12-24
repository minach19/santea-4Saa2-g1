package com.santea.appointment.googlecalendar;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "google_calendar_oauth_states")
public class GoogleCalendarOAuthState {

    @Id
    private String state;

    private Long patientId;
    private Instant createdAt;

    protected GoogleCalendarOAuthState() {
    }

    public GoogleCalendarOAuthState(
            String state,
            Long patientId,
            Instant createdAt
    ) {
        this.state = state;
        this.patientId = patientId;
        this.createdAt = createdAt;
    }

    public Long getPatientId() {
        return patientId;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
