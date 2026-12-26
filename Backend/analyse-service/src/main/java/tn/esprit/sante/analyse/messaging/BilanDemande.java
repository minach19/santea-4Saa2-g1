package tn.esprit.sante.analyse.messaging;

/** Message mis dans la file : seulement le numero du bilan, aucune donnee medicale. */
public record BilanDemande(Long bilanId) {}
