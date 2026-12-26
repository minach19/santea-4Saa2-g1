package org.example.coaching.service;

import org.example.coaching.entity.IntensiteSeance;
import org.example.coaching.entity.SensAjustement;

import java.util.Optional;

/**
 * Regle d'ajustement selon l'effort ressenti (RPE, 1 a 10) des deux dernieres seances realisees
 * (fonction pure) :
 * <ul>
 *   <li>deux RPE de 8 ou plus : intensite des seances a venir baissee d'un niveau (minimum FAIBLE) ;</li>
 *   <li>deux RPE de 4 ou moins : intensite augmentee d'un niveau, sans depasser le plafond
 *       (intensite conseillee par l'adaptation au regime, sinon ELEVEE).</li>
 * </ul>
 */
public final class RegleAjustementRpe {

    public static final int RPE_ELEVE = 8;
    public static final int RPE_FAIBLE = 4;

    private RegleAjustementRpe() {
    }

    public static Optional<SensAjustement> evaluer(int rpePrecedent, int rpeDernier) {
        if (rpePrecedent >= RPE_ELEVE && rpeDernier >= RPE_ELEVE) {
            return Optional.of(SensAjustement.BAISSE);
        }
        if (rpePrecedent <= RPE_FAIBLE && rpeDernier <= RPE_FAIBLE) {
            return Optional.of(SensAjustement.HAUSSE);
        }
        return Optional.empty();
    }

    public static IntensiteSeance appliquer(IntensiteSeance actuelle, SensAjustement sens, IntensiteSeance plafond) {
        IntensiteSeance[] niveaux = IntensiteSeance.values();
        if (sens == SensAjustement.BAISSE) {
            return niveaux[Math.max(0, actuelle.ordinal() - 1)];
        }
        if (actuelle.ordinal() >= plafond.ordinal()) {
            return actuelle;
        }
        return niveaux[actuelle.ordinal() + 1];
    }
}
