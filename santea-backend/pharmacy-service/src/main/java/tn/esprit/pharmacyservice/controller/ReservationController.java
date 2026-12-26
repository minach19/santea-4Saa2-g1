package tn.esprit.pharmacyservice.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import tn.esprit.pharmacyservice.dto.ReservationRequest;
import tn.esprit.pharmacyservice.entity.Reservation;
import tn.esprit.pharmacyservice.service.ReservationService;

import java.util.List;

@RestController
@RequestMapping("/api/reservations")
@RequiredArgsConstructor
public class ReservationController {

    private final ReservationService reservationService;

    /** Patient : demande de reservation (202 : le stock est reserve de facon asynchrone). */
    @PostMapping
    public ResponseEntity<Reservation> reserver(@RequestHeader("Authorization") String auth,
                                                @Valid @RequestBody ReservationRequest req) {
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(reservationService.creer(req, auth));
    }

    /** Patient : ses reservations, les plus recentes d'abord. */
    @GetMapping("/mes-reservations")
    public List<Reservation> mesReservations(@RequestHeader("Authorization") String auth) {
        return reservationService.mesReservations(auth);
    }

    /** Patient : annuler (le stock reserve est rendu). */
    @PatchMapping("/{id}/annuler")
    public Reservation annuler(@RequestHeader("Authorization") String auth, @PathVariable String id) {
        return reservationService.annuler(id, auth);
    }

    /** Pharmacien : reservations d'une pharmacie. */
    @GetMapping("/pharmacie/{pharmacyId}")
    public List<Reservation> deLaPharmacie(@RequestHeader("Authorization") String auth,
                                           @PathVariable String pharmacyId) {
        return reservationService.reservationsDeLaPharmacie(pharmacyId, auth);
    }

    /** Pharmacien : produit remis au patient. */
    @PatchMapping("/{id}/retiree")
    public Reservation retiree(@RequestHeader("Authorization") String auth, @PathVariable String id) {
        return reservationService.marquerRetiree(id, auth);
    }
}
