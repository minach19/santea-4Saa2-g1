package org.example.coaching.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.coaching.entity.ProgrammeSportif;
import org.example.coaching.mapper.ProgrammeMapper;
import org.example.coaching.repository.ProgrammeRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Objects;

/**
 * Au demarrage : remet en coherence la duree des programmes deja enregistres avec leurs dates
 * (avant cette regle, une duree pouvait etre saisie a la main, ex. 7 semaines du 16 au 30 decembre).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class CorrectionDureeProgrammes implements ApplicationRunner {

    private final ProgrammeRepository programmeRepository;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        List<ProgrammeSportif> corriges = programmeRepository.findAll().stream()
                .filter(p -> p.getDateDebut() != null && p.getDateFin() != null)
                .filter(p -> !Objects.equals(p.getDureeSemaines(),
                        ProgrammeMapper.dureeEnSemaines(p.getDateDebut(), p.getDateFin())))
                .peek(p -> p.setDureeSemaines(ProgrammeMapper.dureeEnSemaines(p.getDateDebut(), p.getDateFin())))
                .toList();
        if (!corriges.isEmpty()) {
            programmeRepository.saveAll(corriges);
            log.info("Duree recalculee a partir des dates pour {} programme(s) : {}", corriges.size(),
                    corriges.stream().map(ProgrammeSportif::getId).toList());
        }
    }
}
