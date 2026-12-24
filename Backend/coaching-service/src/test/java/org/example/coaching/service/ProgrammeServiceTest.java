package org.example.coaching.service;

import org.example.coaching.dto.ProgrammeRequest;
import org.example.coaching.dto.ProgrammeResponse;
import org.example.coaching.entity.NiveauProgramme;
import org.example.coaching.entity.ProgrammeSportif;
import org.example.coaching.entity.StatutProgramme;
import org.example.coaching.exception.UserServiceIndisponibleException;
import org.example.coaching.messaging.ProgrammeCree;
import org.example.coaching.messaging.ProgrammeModifie;
import org.example.coaching.messaging.TransactionFactice;
import org.example.coaching.repository.ProgrammeRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDate;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.given;
import static org.mockito.BDDMockito.willAnswer;
import static org.mockito.BDDMockito.willThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.verifyNoInteractions;

/** Signaux ProgrammeCree (creation) et ProgrammeModifie (modification), dans la transaction. Sans base ni RabbitMQ. */
@ExtendWith(MockitoExtension.class)
class ProgrammeServiceTest {

    private static final ProgrammeRequest REQUETE = new ProgrammeRequest(7L, 4L, " TEST ", null, "Endurance",
            NiveauProgramme.DEBUTANT, LocalDate.of(2026, 12, 1), null, 4, null);

    @Mock
    private ProgrammeRepository repository;
    @Mock
    private UserVerificationService users;
    @Mock
    private ApplicationEventPublisher evenements;
    private ProgrammeService service;

    @BeforeEach
    void init() {
        service = new ProgrammeService(repository, users, new TransactionTemplate(new TransactionFactice()), evenements);
    }

    @Test
    void creationVerifieEnregistrePuisSignale() {
        willAnswer(a -> {
            assertThat(TransactionSynchronizationManager.isActualTransactionActive())
                    .as("User Service est appele hors transaction").isFalse();
            return null;
        }).given(users).verifier(7L, 4L);
        given(repository.save(any())).willAnswer(a -> {
            ProgrammeSportif p = a.getArgument(0);
            p.setId(66L);
            return p;
        });
        willAnswer(a -> {
            assertThat(TransactionSynchronizationManager.isActualTransactionActive())
                    .as("sans transaction, le signal serait ignore").isTrue();
            return null;
        }).given(evenements).publishEvent(any(Object.class));

        ProgrammeResponse cree = service.creer(REQUETE);

        assertThat(cree.id()).isEqualTo(66L);
        assertThat(cree.titre()).isEqualTo("TEST");
        assertThat(cree.statut()).isEqualTo(StatutProgramme.EN_PREPARATION);
        InOrder ordre = inOrder(users, repository, evenements);
        ordre.verify(users).verifier(7L, 4L);
        ordre.verify(repository).save(any());
        ordre.verify(evenements).publishEvent((Object) new ProgrammeCree(66L, 7L, 4L));
        ordre.verifyNoMoreInteractions();
    }

    @Test
    void aucunSignalSiUserServiceRefuse() {
        willThrow(new UserServiceIndisponibleException(null)).given(users).verifier(7L, 4L);
        assertThatThrownBy(() -> service.creer(REQUETE)).isInstanceOf(UserServiceIndisponibleException.class);
        verifyNoInteractions(repository, evenements);
    }

    @Test
    void aucunSignalSiEnregistrementImpossible() {
        given(repository.save(any())).willThrow(new DataIntegrityViolationException("test"));
        assertThatThrownBy(() -> service.creer(REQUETE)).isInstanceOf(DataIntegrityViolationException.class);
        verifyNoInteractions(evenements);
    }

    @Test
    void modificationSignaleProgrammeModifie() {
        ProgrammeSportif p = new ProgrammeSportif();
        p.setId(66L);
        p.setPatientId(7L);
        p.setCoachId(4L);
        given(repository.findById(66L)).willReturn(Optional.of(p));
        given(repository.save(any())).willAnswer(a -> a.getArgument(0));

        service.modifier(66L, REQUETE);

        InOrder ordre = inOrder(repository, evenements);
        ordre.verify(repository).save(any());
        // Apres validation, le programme est readapte au regime du patient (Nutrition)
        ordre.verify(evenements).publishEvent((Object) new ProgrammeModifie(66L, 7L, 4L));
    }

    @Test
    void aucunSignalPourSuppressionEtLecture() {
        ProgrammeSportif p = new ProgrammeSportif();
        p.setId(66L);
        p.setPatientId(7L);
        p.setCoachId(4L);
        given(repository.findById(66L)).willReturn(Optional.of(p));

        service.trouverParId(66L);
        service.details(66L);
        service.supprimer(66L);

        verifyNoInteractions(evenements);
    }
}
