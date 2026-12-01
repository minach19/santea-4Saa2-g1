
package com.santea.appointment.event;

import java.time.LocalDate;

public record AppointmentConfirmedEvent(
        String rendezVousId,
        String patientId,
        String doctorId,
        LocalDate dateRendezVous,
        String heureDebut,
        String heureFin,
        String motif
) {}
