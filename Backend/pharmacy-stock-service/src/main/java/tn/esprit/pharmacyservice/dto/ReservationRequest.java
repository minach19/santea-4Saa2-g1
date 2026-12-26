package tn.esprit.pharmacyservice.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Corps de POST /api/reservations : le stock (produit dans une pharmacie) et la quantite voulue. */
@Data @NoArgsConstructor @AllArgsConstructor
public class ReservationRequest {
    @NotBlank(message = "Le stockId est obligatoire")
    private String stockId;
    @Min(value = 1, message = "La quantite doit etre au moins 1")
    @Max(value = 10, message = "10 unites au maximum par reservation")
    private int quantite;
}
