package org.example.coaching.messaging;

import java.time.LocalDateTime;

/** Signal interne a Coaching : une ou plusieurs seances a venir viennent d'etre ajoutees au programme du patient. */
public record SeancesAjoutees(Long patientId, int nombre, LocalDateTime premiere) {
}
