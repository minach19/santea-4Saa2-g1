package org.example.coaching.messaging;

/** Signal interne a Coaching : un programme existant vient d'etre modifie par le coach. */
public record ProgrammeModifie(Long programmeId, Long patientId, Long coachId) {
}
