package org.example.coaching.messaging;

/** Signal interne a Coaching : un programme vient d'etre enregistre (aucune dependance a RabbitMQ). */
public record ProgrammeCree(Long programmeId, Long patientId, Long coachId) {
}
