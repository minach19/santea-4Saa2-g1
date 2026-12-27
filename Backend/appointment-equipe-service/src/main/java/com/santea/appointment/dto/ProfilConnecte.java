package com.santea.appointment.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/** Compte de la personne connectee, lu dans user-service. */
@JsonIgnoreProperties(ignoreUnknown = true)
public record ProfilConnecte(Long id, String statut) {}
