package tn.esprit.sante.user.dto;

import tn.esprit.sante.user.entities.StatutCompte;
import jakarta.validation.constraints.NotNull;

public record StatutRequest(@NotNull StatutCompte statut) {}
