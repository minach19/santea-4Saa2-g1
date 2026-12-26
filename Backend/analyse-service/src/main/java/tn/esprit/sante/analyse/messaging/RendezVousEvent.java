package tn.esprit.sante.analyse.messaging;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.time.LocalDate;

/** Rendez-vous cree, confirme ou annule, publie par les deux services de rendez-vous dans appointment.exchange. */
@JsonIgnoreProperties(ignoreUnknown = true)
public record RendezVousEvent(String rendezVousId, String patientId, String nutritionistId, LocalDate dateRendezVous, String heureDebut) {}
