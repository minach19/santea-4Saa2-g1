package tn.esprit.sante.analyse.messaging;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.time.LocalDate;

/** Demande d'e-mail de confirmation. Le motif, medical, n'en fait pas partie. */
@JsonIgnoreProperties(ignoreUnknown = true)
public record EmailRendezVousEvent(String rendezVousId, String email, String prenom, boolean nutrition,
                                   LocalDate dateRendezVous, String heureDebut) {}
