package tn.esprit.sante.analyse.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Jeton Firebase du navigateur. */
public record AppareilRequest(@NotBlank @Size(max = 512) String jeton) {}
