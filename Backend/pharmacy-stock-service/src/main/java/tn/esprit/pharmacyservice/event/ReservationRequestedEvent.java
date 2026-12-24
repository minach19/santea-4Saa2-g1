package tn.esprit.pharmacyservice.event;

import lombok.*;
import java.time.LocalDateTime;

@Data @NoArgsConstructor @AllArgsConstructor @Builder
public class ReservationRequestedEvent {
    private String eventId;
    private String patientId;
    private String produitId;
    private String pharmacyId;
    private int quantite;
    private LocalDateTime requestedAt;
}