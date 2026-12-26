
package com.santea.servicesantequotidienne.event;

import java.time.LocalDate;

public record ConsultationCompletedEvent(
        String consultationId,
        String rendezVousId,
        String patientId,
        String doctorId,
        String diagnostic,
        String recommandations,
        LocalDate dateConsultation
) {}
