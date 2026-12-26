package org.example.coaching.messaging;

import java.time.LocalDateTime;

/** Signal interne a Coaching : le coach a change la date ou l'heure d'une seance a venir. */
public record SeanceDeplacee(Long patientId, LocalDateTime nouvelleDate) {
}
