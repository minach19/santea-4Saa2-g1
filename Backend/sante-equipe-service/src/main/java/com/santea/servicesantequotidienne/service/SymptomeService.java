package com.santea.servicesantequotidienne.service;

import com.santea.servicesantequotidienne.dto.SymptomeRequest;
import com.santea.servicesantequotidienne.entity.SymptomeList;
import com.santea.servicesantequotidienne.repository.SymptomeListRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class SymptomeService {
    private final SymptomeListRepository repository;

    public SymptomeService(SymptomeListRepository repository) {
        this.repository = repository;
    }
    public SymptomeList ajouterSymptome(SymptomeRequest request) {

        if (request.getNomSymptome() == null
                || request.getNomSymptome().isBlank()) {
            throw new IllegalArgumentException(
                    "Le nom du symptôme est obligatoire");
        }

        if (repository.findByNomSymptome(request.getNomSymptome()).isPresent()) {
            throw new IllegalArgumentException(
                    "Ce symptôme existe déjà");
        }

        SymptomeList symptome = new SymptomeList();
        symptome.setNomSymptome(request.getNomSymptome());
        symptome.setDescription(request.getDescription());

        return repository.save(symptome);
    }
    public SymptomeList modifierSymptome(Long id, SymptomeRequest request) {
        SymptomeList symptome = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Symptôme non trouvé"));
        symptome.setNomSymptome(request.getNomSymptome());
        symptome.setDescription(request.getDescription());
        return repository.save(symptome);
    }
    public List<SymptomeList> getAllSymptomes() {
        return repository.findAll();
    }
    public List<SymptomeList> rechercherParNom(String nom) {
        return repository.findByNomSymptomeContainingIgnoreCase(nom);
    }
    public void supprimerSymptome(Long id) {
        repository.deleteById(id);
    }
}