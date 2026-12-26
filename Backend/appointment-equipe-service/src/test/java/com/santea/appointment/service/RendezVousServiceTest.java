package com.santea.appointment.service;

import com.santea.appointment.client.UserClient;
import com.santea.appointment.dto.RendezVousRequest;
import com.santea.appointment.dto.UserVerification;
import com.santea.appointment.enums.StatusRendezVous;
import com.santea.appointment.event.AppointmentEventPublisher;
import com.santea.appointment.exception.BusinessException;
import com.santea.appointment.googlecalendar.GoogleCalendarService;
import com.santea.appointment.messaging.NotificationRendezVousPublisher;
import com.santea.appointment.messaging.RendezVousEventPublisher;
import com.santea.appointment.model.RendezVous;
import com.santea.appointment.repository.ConsultationRepository;
import com.santea.appointment.repository.RendezVousRepository;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class RendezVousServiceTest {

    @Test
    void rejectsAnotherAppointmentAtTheSameStartTime() {
        RendezVousRepository rendezVousRepository =
                mock(RendezVousRepository.class);
        UserClient userClient = mock(UserClient.class);
        RendezVousService service = service(
                rendezVousRepository,
                userClient,
                mock(GoogleCalendarService.class)
        );

        when(userClient.verifierUtilisateur(anyLong(), anyString()))
                .thenAnswer(invocation -> new UserVerification(
                        invocation.getArgument(0),
                        true,
                        true,
                        invocation.getArgument(1),
                        true
                ));

        LocalDate date = LocalDate.now().plusDays(1);
        RendezVous existing = appointment(StatusRendezVous.PENDING);
        existing.setHeureDebut("10:30");
        when(rendezVousRepository.findByDoctorIdAndDateRendezVous(
                "22",
                date.toString()
        )).thenReturn(List.of(existing));

        RendezVousRequest request = request(date, "10:30");

        assertThrows(
                BusinessException.class,
                () -> service.creerRendezVous(request)
        );
        verify(rendezVousRepository, never()).save(any(RendezVous.class));
    }

    @Test
    void confirmationSynchronizesThePatientCalendar() {
        RendezVousRepository repository = mock(RendezVousRepository.class);
        GoogleCalendarService calendar = mock(GoogleCalendarService.class);
        RendezVousService service = service(repository, mock(UserClient.class), calendar);
        RendezVous appointment = appointment(StatusRendezVous.PENDING);
        when(repository.findById("appointment-1"))
                .thenReturn(Optional.of(appointment));
        when(repository.save(any(RendezVous.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        RendezVous result = service.confirmerRendezVous("appointment-1");

        assertEquals(StatusRendezVous.CONFIRMED, result.getStatus());
        verify(calendar).synchronizeEvent(appointment);
    }

    @Test
    void modifyingAConfirmedAppointmentUpdatesItsCalendarEvent() {
        RendezVousRepository repository = mock(RendezVousRepository.class);
        UserClient userClient = mock(UserClient.class);
        GoogleCalendarService calendar = mock(GoogleCalendarService.class);
        RendezVousService service = service(repository, userClient, calendar);
        RendezVous appointment = appointment(StatusRendezVous.CONFIRMED);
        LocalDate newDate = LocalDate.now().plusDays(2);
        when(repository.findById("appointment-1"))
                .thenReturn(Optional.of(appointment));
        when(repository.findByDoctorIdAndDateRendezVous(
                "22",
                newDate.toString()
        )).thenReturn(List.of());
        when(userClient.verifierUtilisateur(anyLong(), anyString()))
                .thenAnswer(invocation -> new UserVerification(
                        invocation.getArgument(0),
                        true,
                        true,
                        invocation.getArgument(1),
                        true
                ));
        when(repository.save(any(RendezVous.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        RendezVous result = service.modifierRendezVous(
                "appointment-1",
                request(newDate, "11:00")
        );

        assertEquals(newDate.toString(), result.getDateRendezVous());
        verify(calendar).synchronizeEvent(appointment);
    }

    @Test
    void cancellingAnAppointmentDeletesItsCalendarEvent() {
        RendezVousRepository repository = mock(RendezVousRepository.class);
        GoogleCalendarService calendar = mock(GoogleCalendarService.class);
        RendezVousService service = service(repository, mock(UserClient.class), calendar);
        RendezVous appointment = appointment(StatusRendezVous.CONFIRMED);
        appointment.setGoogleCalendarEventId("google-event-1");
        when(repository.findById("appointment-1"))
                .thenReturn(Optional.of(appointment));
        when(calendar.deleteEventIfConnected(appointment)).thenReturn(true);
        when(repository.save(any(RendezVous.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        RendezVous result = service.annulerRendezVous("appointment-1");

        assertEquals(StatusRendezVous.CANCELLED, result.getStatus());
        assertNull(result.getGoogleCalendarEventId());
        verify(calendar).deleteEventIfConnected(appointment);
    }

    private RendezVousService service(
            RendezVousRepository repository,
            UserClient userClient,
            GoogleCalendarService calendar
    ) {
        return new RendezVousService(
                repository,
                mock(ConsultationRepository.class),
                userClient,
                mock(RendezVousEventPublisher.class),
                mock(AppointmentEventPublisher.class),
                calendar,
                mock(NotificationRendezVousPublisher.class)
        );
    }

    private RendezVous appointment(StatusRendezVous status) {
        RendezVous appointment = new RendezVous();
        appointment.setId("appointment-1");
        appointment.setPatientId("11");
        appointment.setDoctorId("22");
        appointment.setDateRendezVous(LocalDate.now().plusDays(1).toString());
        appointment.setHeureDebut("10:30");
        appointment.setMotif("Consultation");
        appointment.setStatus(status);
        return appointment;
    }

    private RendezVousRequest request(LocalDate date, String time) {
        RendezVousRequest request = new RendezVousRequest();
        request.setPatientId("11");
        request.setDoctorId("22");
        request.setDateRendezVous(date);
        request.setHeureDebut(time);
        request.setMotif("Consultation");
        return request;
    }
}
