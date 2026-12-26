package tn.esprit.sante.user.dto;

import tn.esprit.sante.user.entities.Role;
import jakarta.validation.constraints.*;

import java.time.LocalDate;

/** Donnees recues pour creer ou modifier un utilisateur. */
public record UserRequest(
        @NotBlank @Size(max = 50) String nom,
        @NotBlank @Size(max = 50) String prenom,
        @NotBlank @Email String email,
        @Pattern(regexp = "^\\+?[0-9 ]{8,15}$", message = "numero invalide") String telephone,
        @Past LocalDate dateNaissance,
        @NotNull Role role,
        String specialite) {}
