package org.example.coaching.mapper;

import org.example.coaching.dto.ProgrammeRequest;
import org.example.coaching.entity.NiveauProgramme;
import org.example.coaching.entity.ProgrammeSportif;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;

/** La duree d'un programme avec une date de fin se deduit des dates. */
class ProgrammeMapperTest {

    @ParameterizedTest
    @CsvSource({
            "2026-12-16, 2026-12-30, 2",
            "2026-12-01, 2027-01-31, 9",
            "2026-12-02, 2026-12-30, 4",
            "2026-12-16, 2026-12-16, 1",
            "2026-12-16, 2026-12-17, 1",
            "2026-12-16, 2026-12-24, 2"
    })
    void dureeEnSemainesArrondieAuSuperieur(LocalDate debut, LocalDate fin, int semaines) {
        assertThat(ProgrammeMapper.dureeEnSemaines(debut, fin)).isEqualTo(semaines);
    }

    @Test
    void laDureeSaisieEstRemplaceeQuandIlYAUneDateDeFin() {
        ProgrammeRequest requete = new ProgrammeRequest(1L, 4L, "Musculation", null, "muscle sup",
                NiveauProgramme.DEBUTANT, LocalDate.of(2026, 12, 16), LocalDate.of(2026, 12, 30), 7, null);

        ProgrammeSportif p = ProgrammeMapper.toEntity(requete);

        assertThat(p.getDureeSemaines()).isEqualTo(2);
    }

    @Test
    void sansDateDeFinLaDureeSaisieEstGardee() {
        ProgrammeRequest requete = new ProgrammeRequest(1L, 4L, "Endurance", null, "cardio",
                NiveauProgramme.DEBUTANT, LocalDate.of(2026, 12, 16), null, 7, null);

        assertThat(ProgrammeMapper.toEntity(requete).getDureeSemaines()).isEqualTo(7);
    }
}
