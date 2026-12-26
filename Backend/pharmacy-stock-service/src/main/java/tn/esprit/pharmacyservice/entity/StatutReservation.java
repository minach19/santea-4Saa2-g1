package tn.esprit.pharmacyservice.entity;

/**
 * EN_ATTENTE (demande enregistree) -> CONFIRMEE (stock reserve) ou REFUSEE (stock insuffisant) ;
 * CONFIRMEE -> RETIREE (produit remis au patient) ; EN_ATTENTE ou CONFIRMEE -> ANNULEE (par le patient).
 */
public enum StatutReservation {
    EN_ATTENTE, CONFIRMEE, REFUSEE, RETIREE, ANNULEE
}
