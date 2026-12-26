package tn.esprit.pharmacyservice.entity;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

/** Reservation d'un produit par un patient dans une pharmacie (patient et pharmacie : identifiants externes). */
@Document(collection = "reservations")
@Data @NoArgsConstructor @AllArgsConstructor @Builder
public class Reservation {
    @Id
    private String id;
    /** Id User Service du patient (verifie par /api/users/me). */
    @Indexed
    private String patientId;
    private String produitId;
    private String stockId;
    @Indexed
    private String pharmacyId;
    private int quantite;
    private StatutReservation statut;
    /** Raison du refus (STOCK_INSUFFISANT, STOCK_INDISPONIBLE, STOCK_INTROUVABLE). */
    private String motifRefus;
    private LocalDateTime dateDemande;
    private LocalDateTime dateTraitement;
}
