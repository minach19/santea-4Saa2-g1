
package com.santea.servicesantequotidienne.service;

import com.santea.servicesantequotidienne.dto.SymptomeQuotidienRequest;
import com.santea.servicesantequotidienne.entity.JourneeSante;
import com.santea.servicesantequotidienne.entity.SymptomeList;
import com.santea.servicesantequotidienne.entity.SymptomeQuotidien;
import com.santea.servicesantequotidienne.repository.JourneeSanteRepository;
import com.santea.servicesantequotidienne.repository.SymptomeListRepository;
import com.santea.servicesantequotidienne.repository.SymptomeQuotidienRepository;

import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;

@Service
public class SymptomeQuotidienService {

    private final SymptomeQuotidienRepository sqRepository;
    private final JourneeSanteRepository journeeRepository;
    private final SymptomeListRepository symptomeRepository;

    public SymptomeQuotidienService(
            SymptomeQuotidienRepository sqRepository,
            JourneeSanteRepository journeeRepository,
            SymptomeListRepository symptomeRepository) {
        this.sqRepository = sqRepository;
        this.journeeRepository = journeeRepository;
        this.symptomeRepository = symptomeRepository;
    }

    // Ajouter un symptôme à une journée
    public SymptomeQuotidien ajouterSymptomeALaJournee(
            SymptomeQuotidienRequest request) {

        JourneeSante journee = journeeRepository.findById(request.getJourneeSanteId())
                .orElseThrow(() -> new RuntimeException("Journée non trouvée"));

        if (!journee.getUserId().equals(request.getUserId())) {
            throw new IllegalArgumentException(
                    "Cette journée n'appartient pas à cet utilisateur");
        }

        SymptomeList symptome = symptomeRepository.findById(request.getSymptomeId())
                .orElseThrow(() -> new RuntimeException("Symptôme non trouvé"));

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

    // Afficher les symptômes d'un patient à une date précise
    public List<SymptomeQuotidien> afficherSymptomesParUtilisateurEtDate(
            Long userId, LocalDate date) {
        return sqRepository.findByUserIdAndDate(userId, date);
    }

    // Modifier un symptôme quotidien
    public SymptomeQuotidien modifierSymptomeQuotidien(
            Long id, SymptomeQuotidienRequest request) {

        SymptomeQuotidien sq = sqRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Symptôme quotidien non trouvé"));

        if (request.getSymptomeId() != null) {
            SymptomeList symptome = symptomeRepository.findById(request.getSymptomeId())
                    .orElseThrow(() -> new RuntimeException("Symptôme non trouvé"));
            sq.setSymptome(symptome);
        }

        if (request.getIntensite() != null) {
            sq.setIntensite(request.getIntensite());
        }

        if (request.getDate() != null) {
            sq.setDate(request.getDate());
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
