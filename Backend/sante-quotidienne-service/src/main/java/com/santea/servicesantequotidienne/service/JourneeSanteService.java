package com.santea.servicesantequotidienne.service;

import com.santea.servicesantequotidienne.dto.JourneeSanteRequest;
import com.santea.servicesantequotidienne.entity.JourneeSante;
import com.santea.servicesantequotidienne.messaging.ImcCalculationRequested;
import com.santea.servicesantequotidienne.messaging.NotificationEvent;
import com.santea.servicesantequotidienne.messaging.VigilanceDemandee;
import com.santea.servicesantequotidienne.repository.JourneeSanteRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;

@Service
public class JourneeSanteService {

    private final JourneeSanteRepository repository;
    private final ApplicationEventPublisher eventPublisher;

    public JourneeSanteService(JourneeSanteRepository repository, ApplicationEventPublisher eventPublisher) {
        this.repository = repository;
        this.eventPublisher = eventPublisher;
    }

    @Transactional
    public JourneeSante ajouterJournee(JourneeSanteRequest request) {
        JourneeSante journee = new JourneeSante();
        mapperDtoToEntity(request, journee);
        JourneeSante saved = repository.save(journee);
        eventPublisher.publishEvent(new ImcCalculationRequested(saved.getId()));
        eventPublisher.publishEvent(NotificationEvent.de(saved.getUserId(), "SANTE", "Suivi du jour enregistré",
                "Votre suivi du " + saved.getDate().format(DateTimeFormatter.ofPattern("dd/MM/yyyy")) + " est enregistré."));
        eventPublisher.publishEvent(new VigilanceDemandee(saved.getUserId()));
        return saved;
    }

    @Transactional
    public JourneeSante modifierJournee(Long id, JourneeSanteRequest request) {
        JourneeSante journee = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Journée non trouvée"));
        mapperDtoToEntity(request, journee);
        journee.setImc(null);
        JourneeSante saved = repository.save(journee);
        eventPublisher.publishEvent(new ImcCalculationRequested(saved.getId()));
        eventPublisher.publishEvent(new VigilanceDemandee(saved.getUserId()));
        return saved;
    }

    @Transactional
    public void calculerImcPourJournee(Long id) {
        repository.findById(id).ifPresent(journee -> {
            calculerImc(journee);
            repository.save(journee);
        });
    }

    public List<JourneeSante> getJourneesByUser(Long userId) {
        return repository.findByUserIdOrderByDateDesc(userId);
    }
    public List<JourneeSante> rechercherParDate(Long userId, LocalDate start, LocalDate end) {
        return repository.findByUserIdAndDateBetweenOrderByDateDesc(userId, start, end);
    }
    @Transactional
    public void supprimerJournee(Long id) {
        repository.findById(id).ifPresent(j -> eventPublisher.publishEvent(new VigilanceDemandee(j.getUserId())));
        repository.deleteById(id);
    }
    private void mapperDtoToEntity(JourneeSanteRequest request, JourneeSante journee) {
        journee.setUserId(request.getUserId());
        journee.setDate(request.getDate());
        journee.setPoids(request.getPoids());
        journee.setTaille(request.getTaille());
        journee.setTensionSystolique(request.getTensionSystolique());
        journee.setTensionDiastolique(request.getTensionDiastolique());
        journee.setSommeil(request.getSommeil());
        journee.setActivitePhysique(request.getActivitePhysique());
        journee.setEauBue(request.getEauBue());
        journee.setCalories(request.getCalories());
        journee.setStress(request.getStress());
        journee.setHumeur(request.getHumeur());
        journee.setAlimentation(request.getAlimentation());
    }
    private void calculerImc(JourneeSante journee) {
        journee.setImc(null);
        if (journee.getPoids() != null && journee.getTaille() != null && journee.getTaille() > 0) {
            float t = journee.getTaille() > 3 ? journee.getTaille() / 100 : journee.getTaille();
            float imc = journee.getPoids() / (t * t);
            journee.setImc(Math.round(imc * 10.0f) / 10.0f);
        }
    }
}