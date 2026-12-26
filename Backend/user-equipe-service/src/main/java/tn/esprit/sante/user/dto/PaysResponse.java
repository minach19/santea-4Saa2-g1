package tn.esprit.sante.user.dto;

/** Pays deduit du numero de telephone d'un utilisateur. */
public record PaysResponse(Long id, String telephone, String indicatif, String pays, String drapeau) {
}
