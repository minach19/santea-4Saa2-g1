package com.santea.appointment.googlecalendar;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface GoogleCalendarConnectionRepository
        extends MongoRepository<GoogleCalendarConnection, Long> {
}
