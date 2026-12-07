
package com.santea.servicesantequotidienne.service;

import com.santea.servicesantequotidienne.dto.SymptomeQuotidienRequest;
import com.santea.servicesantequotidienne.entity.JourneeSante;
import com.santea.servicesantequotidienne.entity.SymptomeList;
import com.santea.servicesantequotidienne.entity.SymptomeQuotidien;
import com.santea.servicesantequotidienne.repository.JourneeSanteRepository;
import com.santea.servicesantequotidienne.repository.SymptomeListRepository;
import com.santea.servicesantequotidienne.repository.SymptomeQuotidienRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
public class SymptomeQuotidienService {

    private final SymptomeQuotidienRepository sqRepository;
    private final JourneeSanteRepository journeeRepository;
    private final SymptomeListRepository symptomeRepository;
    private final JourneeSanteService journeeSanteService;

    public SymptomeQuotidienService(
            SymptomeQuotidienRepository sqRepository,
            JourneeSanteRepository journeeRepository,
            SymptomeListRepository symptomeRepository,
            JourneeSanteService journeeSanteService) {
        this.sqRepository = sqRepository;
        this.journeeRepository = journeeRepository;
        this.symptomeRepository = symptomeRepository;
        this.journeeSanteService = journeeSanteService;
    }

    // Ajouter un symptôme à une journée
    @Transactional
    public SymptomeQuotidien ajouterSymptomeALaJournee(
            SymptomeQuotidienRequest request) {

        if (request.getUserId() == null || request.getDate() == null) {
            throw new IllegalArgumentException(
                    "L'utilisateur et la date du symptôme sont obligatoires");
        }

        SymptomeList symptome = symptomeRepository.findById(request.getSymptomeId())
                .orElseThrow(() -> new RuntimeException("Symptôme non trouvé"));

        JourneeSante journee = request.getJourneeSanteId() == null
                ? journeeSanteService.trouverOuCreerJournee(
                        request.getUserId(), request.getDate())
                : journeeRepository.findById(request.getJourneeSanteId())
                        .orElseThrow(() -> new RuntimeException("Journée non trouvée"));

        if (!journee.getUserId().equals(request.getUserId())
                || !journee.getDate().equals(request.getDate())) {
            throw new IllegalArgumentException(
                    "La journée ne correspond pas à cet utilisateur et à cette date");
        }

        SymptomeQuotidien sq = new SymptomeQuotidien();
        sq.setUserId(request.getUserId());
        sq.setJourneeSante(journee);
        sq.setSymptome(symptome);
        sq.setIntensite(request.getIntensite());
        sq.setDate(request.getDate());

        return sqRepository.save(sq);
    }

    // Afficher les symptômes d'une journée
    public List<SymptomeQuotidien> afficherSymptomesParJournee(Long journeeSanteId) {
        return sqRepository.findByJourneeSanteId(journeeSanteId);
    }

    public List<SymptomeQuotidien> afficherSymptomesParUtilisateur(Long userId) {
        return sqRepository.findByUserIdOrderByDateDesc(userId);
    }

    // Afficher les symptômes d'un patient à une date précise
    public List<SymptomeQuotidien> afficherSymptomesParUtilisateurEtDate(
            Long userId, LocalDate date) {
        return sqRepository.findByUserIdAndDate(userId, date);
    }

    // Modifier un symptôme quotidien
    @Transactional
    public SymptomeQuotidien modifierSymptomeQuotidien(
            Long id, SymptomeQuotidienRequest request) {

        SymptomeQuotidien sq = sqRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Symptôme quotidien non trouvé"));

        if (request.getUserId() != null
                && !sq.getUserId().equals(request.getUserId())) {
            throw new IllegalArgumentException(
                    "Ce symptôme n'appartient pas à cet utilisateur");
        }

        if (request.getSymptomeId() != null) {
            SymptomeList symptome = symptomeRepository.findById(request.getSymptomeId())
                    .orElseThrow(() -> new RuntimeException("Symptôme non trouvé"));
            sq.setSymptome(symptome);
        }

        if (request.getJourneeSanteId() != null || request.getDate() != null) {
            JourneeSante journee = request.getJourneeSanteId() != null
                    ? journeeRepository.findById(request.getJourneeSanteId())
                            .orElseThrow(() -> new RuntimeException("Journée non trouvée"))
                    : journeeSanteService.trouverOuCreerJournee(
                            sq.getUserId(), request.getDate());

            if (!journee.getUserId().equals(sq.getUserId())) {
                throw new IllegalArgumentException(
                        "Cette journée n'appartient pas à cet utilisateur");
            }

            if (request.getDate() != null
                    && !journee.getDate().equals(request.getDate())) {
                throw new IllegalArgumentException(
                        "La date ne correspond pas à la journée sélectionnée");
            }

            sq.setJourneeSante(journee);
            sq.setDate(journee.getDate());
        }

        if (request.getIntensite() != null) {
            sq.setIntensite(request.getIntensite());
        }

        return sqRepository.save(sq);
    }

    // Supprimer un symptôme quotidien
    public void supprimerSymptomeQuotidien(Long id) {
        if (!sqRepository.existsById(id)) {
            throw new RuntimeException("Symptôme quotidien non trouvé");
        }

        sqRepository.deleteById(id);
    }
}
