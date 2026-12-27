package com.santea.servicesantequotidienne.messaging;

import com.santea.servicesantequotidienne.entity.JourneeSante;
import com.santea.servicesantequotidienne.repository.JourneeSanteRepository;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * Envoie au module nutrition les calories et le poids recents du patient, et rien d'autre.
 * Chaque message porte toute la periode : un message perdu est repare par le suivant.
 */
@Component
public class MesuresNutritionPublisher {

    public static final String EXCHANGE = "santea.domain.events";
    public static final String CLE = "MesuresNutritionMisesAJour";
    private static final int JOURS = 28;

    public record Mesures(Long patientId, List<Jour> jours) { }
    public record Jour(LocalDate date, Integer calories, Float poids) { }

    private final RabbitTemplate rabbitTemplate;
    private final ObjectMapper objectMapper;
    private final JourneeSanteRepository journees;

    public MesuresNutritionPublisher(RabbitTemplate rabbitTemplate, ObjectMapper objectMapper, JourneeSanteRepository journees) {
        this.rabbitTemplate = rabbitTemplate;
        this.objectMapper = objectMapper;
        this.journees = journees;
    }

    public void publier(Long patientId) {
        LocalDate jour = LocalDate.now(ZoneId.of("Africa/Tunis"));
        // Une seule journee par date : la derniere enregistree.
        Map<LocalDate, Jour> parDate = new TreeMap<>();
        journees.findByUserIdAndDateBetweenOrderByDateDesc(patientId, jour.minusDays(JOURS - 1L), jour).stream()
                .sorted(Comparator.comparing(JourneeSante::getId))
                .forEach(j -> parDate.put(j.getDate(), new Jour(j.getDate(), j.getCalories(), j.getPoids())));
        rabbitTemplate.convertAndSend(EXCHANGE, CLE,
                objectMapper.writeValueAsString(new Mesures(patientId, List.copyOf(parDate.values()))));
    }

    @Configuration
    static class Echange {
        @Bean
        TopicExchange evenementsDuDomaine() { return new TopicExchange(EXCHANGE, true, false); }
    }
}
