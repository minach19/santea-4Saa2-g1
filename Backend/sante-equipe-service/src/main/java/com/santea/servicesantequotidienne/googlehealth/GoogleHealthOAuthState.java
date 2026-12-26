package com.santea.servicesantequotidienne.googlehealth;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "google_health_oauth_state")
public class GoogleHealthOAuthState {
    @Id @Column(length = 64) private String state;
    @Column(name = "patient_id", nullable = false) private Long patientId;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(nullable = false) private boolean consumed;
    protected GoogleHealthOAuthState() {}
    public GoogleHealthOAuthState(String state, Long patientId, Instant createdAt) {
        this.state = state; this.patientId = patientId; this.createdAt = createdAt;
    }
    public String getState() { return state; }
    public Long getPatientId() { return patientId; }
    public Instant getCreatedAt() { return createdAt; }
}
