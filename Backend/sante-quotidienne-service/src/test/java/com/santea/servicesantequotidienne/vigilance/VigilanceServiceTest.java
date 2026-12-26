package com.santea.servicesantequotidienne.vigilance;

import com.santea.servicesantequotidienne.entity.*;
import com.santea.servicesantequotidienne.messaging.NotificationEvent;
import com.santea.servicesantequotidienne.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class VigilanceServiceTest {

    private final LocalDate jour = LocalDate.now(ZoneId.of("Africa/Tunis"));
    private final JourneeSanteRepository journees = mock(JourneeSanteRepository.class);
    private final SymptomeQuotidienRepository symptomes = mock(SymptomeQuotidienRepository.class);
    private final SuiviVigilanceRepository suivis = mock(SuiviVigilanceRepository.class);
    private final ApplicationEventPublisher evenements = mock(ApplicationEventPublisher.class);
    private final VigilanceService service = new VigilanceService(journees, symptomes, suivis, evenements);
    private final SuiviVigilance suivi = new SuiviVigilance(1L);

    @BeforeEach
    void alerteEnCours() {
        JourneeSante j = JourneeSante.builder().id(1L).userId(1L).date(jour).build();
        SymptomeQuotidien s = SymptomeQuotidien.builder().userId(1L).journeeSante(j).intensite("forte")
                .symptome(SymptomeList.builder().nomSymptome("Essoufflement").build()).build();
        when(journees.findByUserIdAndDateBetweenOrderByDateDesc(any(), any(), any())).thenReturn(List.of(j));
        when(symptomes.findByJourneeSante_UserIdAndJourneeSante_DateBetween(any(), any(), any())).thenReturn(List.of(s));
        when(suivis.findById(1L)).thenReturn(Optional.of(suivi));
    }

    @Test
    void previentUneSeuleFoisQuandLeNiveauMonte() {
        service.evaluer(1L);
        service.evaluer(1L);
        verify(evenements, times(1)).publishEvent(any(NotificationEvent.class));
        assertEquals(NiveauVigilance.ALERTE, suivi.getNiveau());
    }

    @Test
    void neRepetePasUneAlerteRecente() {
        suivi.setNiveauAlerte(NiveauVigilance.ALERTE);
        suivi.setDateAlerte(jour.minusDays(1));
        service.evaluer(1L);
        verifyNoInteractions(evenements);
    }

    @Test
    void previentANouveauQuelquesJoursPlusTard() {
        suivi.setNiveauAlerte(NiveauVigilance.ALERTE);
        suivi.setDateAlerte(jour.minusDays(5));
        service.evaluer(1L);
        verify(evenements).publishEvent(any(NotificationEvent.class));
    }
}
