package tn.esprit.pharmacyservice.event;

import lombok.*;
import java.time.LocalDateTime;

@Data @NoArgsConstructor @AllArgsConstructor @Builder
public class StockUpdatedEvent {
    private String eventId;
    private String produitId;
    private String pharmacyId;
    private int quantite;
    private double prixVente;
    private String statut;
    private String action;
    private LocalDateTime occurredAt;
}
