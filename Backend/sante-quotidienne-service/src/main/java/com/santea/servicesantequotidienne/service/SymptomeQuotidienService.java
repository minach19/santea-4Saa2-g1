package com.santea.servicesantequotidienne.service;

import com.santea.servicesantequotidienne.dto.SymptomeQuotidienRequest;
import com.santea.servicesantequotidienne.entity.JourneeSante;
import com.santea.servicesantequotidienne.entity.SymptomeList;
import com.santea.servicesantequotidienne.entity.SymptomeQuotidien;
import com.santea.servicesantequotidienne.messaging.NotificationEvent;
import com.santea.servicesantequotidienne.messaging.VigilanceDemandee;
import com.santea.servicesantequotidienne.repository.JourneeSanteRepository;
import com.santea.servicesantequotidienne.repository.SymptomeListRepository;
import com.santea.servicesantequotidienne.repository.SymptomeQuotidienRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;

@Service
public class SymptomeQuotidienService {
    private final SymptomeQuotidienRepository sqRepository;
    private final JourneeSanteRepository journeeRepository;
    private final SymptomeListRepository symptomeRepository;
    private final ApplicationEventPublisher eventPublisher;
    public SymptomeQuotidienService(SymptomeQuotidienRepository sqRepository,
                                    JourneeSanteRepository journeeRepository,
                                    SymptomeListRepository symptomeRepository,
                                    ApplicationEventPublisher eventPublisher) {
        this.sqRepository = sqRepository;
        this.journeeRepository = journeeRepository;
        this.symptomeRepository = symptomeRepository;
        this.eventPublisher = eventPublisher;
    }
    public SymptomeQuotidien ajouterSymptomeALaJournee(SymptomeQuotidienRequest request) {
        JourneeSante journee = journeeRepository.findById(request.getJourneeSanteId())
                .orElseThrow(() -> new RuntimeException("Journée non trouvée"));

        SymptomeList symptome = symptomeRepository.findById(request.getSymptomeId())
                .orElseThrow(() -> new RuntimeException("Symptôme non trouvé"));
        SymptomeQuotidien sq = new SymptomeQuotidien();
        sq.setUserId(request.getUserId());
        sq.setJourneeSante(journee);
        sq.setSymptome(symptome);
        sq.setIntensite(request.getIntensite());
        sq.setDate(request.getDate());

        SymptomeQuotidien saved = sqRepository.save(sq);
        boolean forte = "forte".equalsIgnoreCase(saved.getIntensite());
        eventPublisher.publishEvent(NotificationEvent.de(saved.getUserId(), "SYMPTOMES", "Symptôme ajouté à votre suivi",
                symptome.getNomSymptome() + (forte
                        ? " (intensité forte) : si cela persiste ou s'aggrave, contactez votre médecin."
                        : " est noté dans votre suivi.")));
        eventPublisher.publishEvent(new VigilanceDemandee(journee.getUserId()));
        return saved;
    }

    public SymptomeQuotidien modifierSymptomeQuotidien(Long id, SymptomeQuotidienRequest request) {
        SymptomeQuotidien sq = sqRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Symptôme quotidien non trouvé"));
        if (request.getSymptomeId() != null) {
            SymptomeList symptome = symptomeRepository.findById(request.getSymptomeId())
                    .orElseThrow(() -> new RuntimeException("Symptôme non trouvé"));
            sq.setSymptome(symptome);
        }
        sq.setIntensite(request.getIntensite());
        sq.setDate(request.getDate());
        SymptomeQuotidien saved = sqRepository.save(sq);
        eventPublisher.publishEvent(new VigilanceDemandee(saved.getUserId()));
        return saved;
    }
    public void supprimerSymptomeQuotidien(Long id) {
        Long userId = sqRepository.findById(id).map(SymptomeQuotidien::getUserId).orElse(null);
        sqRepository.deleteById(id);
        if (userId != null) eventPublisher.publishEvent(new VigilanceDemandee(userId));
    }
}