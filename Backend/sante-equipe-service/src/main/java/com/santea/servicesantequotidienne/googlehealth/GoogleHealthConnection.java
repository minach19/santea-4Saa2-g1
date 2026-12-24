package com.santea.servicesantequotidienne.googlehealth;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "google_health_connection", uniqueConstraints = @UniqueConstraint(columnNames = "patient_id"))
public class GoogleHealthConnection {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "patient_id", nullable = false) private Long patientId;
    @Column(name = "health_user_id", nullable = false) private String healthUserId;
    @Column(name = "refresh_token_ciphertext", nullable = false, length = 4096) private String refreshTokenCiphertext;
    @Column(name = "access_token_ciphertext", length = 4096) private String accessTokenCiphertext;
    @Column(name = "access_token_expires_at") private Instant accessTokenExpiresAt;
    @Column(name = "last_synced_at") private Instant lastSyncedAt;

    protected GoogleHealthConnection() {}
    public GoogleHealthConnection(Long patientId, String healthUserId, String refreshTokenCiphertext,
                                  String accessTokenCiphertext, Instant accessTokenExpiresAt) {
        this.patientId = patientId; this.healthUserId = healthUserId;
        this.refreshTokenCiphertext = refreshTokenCiphertext;
        this.accessTokenCiphertext = accessTokenCiphertext; this.accessTokenExpiresAt = accessTokenExpiresAt;
    }
    public Long getPatientId() { return patientId; }
    public String getHealthUserId() { return healthUserId; }
    public String getRefreshTokenCiphertext() { return refreshTokenCiphertext; }
    public String getAccessTokenCiphertext() { return accessTokenCiphertext; }
    public Instant getAccessTokenExpiresAt() { return accessTokenExpiresAt; }
    public Instant getLastSyncedAt() { return lastSyncedAt; }
    public void setRefreshTokenCiphertext(String v) { refreshTokenCiphertext = v; }
    public void setHealthUserId(String v) { healthUserId = v; }
    public void setAccessTokenCiphertext(String v) { accessTokenCiphertext = v; }
    public void setAccessTokenExpiresAt(Instant v) { accessTokenExpiresAt = v; }
    public void setLastSyncedAt(Instant v) { lastSyncedAt = v; }
}
