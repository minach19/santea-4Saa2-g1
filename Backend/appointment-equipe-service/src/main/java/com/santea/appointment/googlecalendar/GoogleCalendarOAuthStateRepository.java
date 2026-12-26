package com.santea.appointment.googlecalendar;

import org.springframework.data.mongodb.repository.MongoRepository;

import java.time.Instant;

public interface GoogleCalendarOAuthStateRepository
        extends MongoRepository<GoogleCalendarOAuthState, String> {

    void deleteByCreatedAtBefore(Instant cutoff);
}
