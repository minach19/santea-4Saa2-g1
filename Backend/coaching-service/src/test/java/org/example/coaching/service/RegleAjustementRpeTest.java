package org.example.coaching.service;

import org.example.coaching.entity.IntensiteSeance;
import org.example.coaching.entity.SensAjustement;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.assertj.core.api.Assertions.assertThat;

/** Regle d'ajustement selon l'effort ressenti : fonction pure. */
class RegleAjustementRpeTest {

    @ParameterizedTest
    @CsvSource({
            "8, 8, BAISSE", "9, 10, BAISSE",
            "4, 4, HAUSSE", "1, 3, HAUSSE",
            "8, 7, ''", "5, 9, ''", "4, 5, ''", "6, 6, ''"
    })
    void evaluerLesDeuxDerniersRessentis(int precedent, int dernier, String attendu) {
        assertThat(RegleAjustementRpe.evaluer(precedent, dernier).map(Enum::name).orElse(""))
                .isEqualTo(attendu == null ? "" : attendu);
    }

    @ParameterizedTest
    @CsvSource({
            "ELEVEE, BAISSE, ELEVEE, MODEREE",
            "MODEREE, BAISSE, ELEVEE, FAIBLE",
            "FAIBLE, BAISSE, ELEVEE, FAIBLE",
            "FAIBLE, HAUSSE, ELEVEE, MODEREE",
            "MODEREE, HAUSSE, ELEVEE, ELEVEE",
            "MODEREE, HAUSSE, MODEREE, MODEREE",
            "ELEVEE, HAUSSE, MODEREE, ELEVEE"
    })
    void appliquerUnNiveauSansDepasserLePlafond(IntensiteSeance actuelle, SensAjustement sens,
                                                IntensiteSeance plafond, IntensiteSeance attendue) {
        assertThat(RegleAjustementRpe.appliquer(actuelle, sens, plafond)).isEqualTo(attendue);
    }
}
