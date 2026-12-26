package com.santea.appointment.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/** Prenom et adresse e-mail d'un patient, lus dans user-service. */
@JsonIgnoreProperties(ignoreUnknown = true)
public record ContactPatient(String prenom, String email) {}
