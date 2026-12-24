package org.example.coaching.messaging;

import org.example.coaching.entity.ProgrammeSportif;
import org.example.coaching.entity.StatutProgramme;
import org.example.coaching.repository.ProgrammeRepository;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

class ConsultationEventConsumerTest {

    private final ProgrammeRepository repository = mock(ProgrammeRepository.class);
    private final ConsultationEventConsumer consumer = new ConsultationEventConsumer(repository);

    private static DomainEvent consultation(UUID id, Object patientId) {
        return new DomainEvent(id, "ConsultationCompleted", Instant.now(), "c-1",
                patientId == null ? Map.of("doctorId", 2) : Map.of("patientId", patientId, "doctorId", 2));
    }

    @Test
    void consultationTermineeLitLesProgrammesDuPatient() {
        ProgrammeSportif enCours = mock(ProgrammeSportif.class);
        given(enCours.getStatut()).willReturn(StatutProgramme.EN_COURS);
        given(repository.findByPatientIdOrderByDateDebutDesc(7L)).willReturn(List.of(enCours));

        consumer.recevoir(consultation(UUID.randomUUID(), 7));

        verify(repository).findByPatientIdOrderByDateDebutDesc(7L);
    }

    @Test
    void identifiantTexteNumeriqueAccepte() {
        consumer.recevoir(consultation(UUID.randomUUID(), "7"));
        verify(repository).findByPatientIdOrderByDateDebutDesc(7L);
    }

    @Test
    void doublonIgnore() {
        UUID id = UUID.randomUUID();
        consumer.recevoir(consultation(id, 7));
        consumer.recevoir(consultation(id, 7));
        verify(repository, times(1)).findByPatientIdOrderByDateDebutDesc(7L);
    }

    @Test
    void typeInattenduRefuse() {
        DomainEvent autre = new DomainEvent(UUID.randomUUID(), "NutritionPlanCreated", Instant.now(), "1",
                Map.of("patientId", 7));
        assertThatThrownBy(() -> consumer.recevoir(autre)).isInstanceOf(AmqpRejectAndDontRequeueException.class);
        verifyNoInteractions(repository);
    }

    @Test
    void patientAbsentOuInvalideRefuse() {
        assertThatThrownBy(() -> consumer.recevoir(consultation(UUID.randomUUID(), null)))
                .isInstanceOf(AmqpRejectAndDontRequeueException.class);
        assertThatThrownBy(() -> consumer.recevoir(consultation(UUID.randomUUID(), "abc")))
                .isInstanceOf(AmqpRejectAndDontRequeueException.class);
        assertThatThrownBy(() -> consumer.recevoir(consultation(UUID.randomUUID(), -3)))
                .isInstanceOf(AmqpRejectAndDontRequeueException.class);
        verifyNoInteractions(repository);
    }
}
