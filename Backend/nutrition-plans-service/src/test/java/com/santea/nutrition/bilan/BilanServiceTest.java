package com.santea.nutrition.bilan;

import com.santea.nutrition.messaging.NotificationEvent;
import com.santea.nutrition.repository.PlanNutritionnelRepository;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class BilanServiceTest {

    @Test
    void previentUneSeuleFois() {
        LocalDate jour = LocalDate.now(ZoneId.of("Africa/Tunis"));
        MesureNutritionRepository mesures = mock(MesureNutritionRepository.class);
        SuiviBilanRepository suivis = mock(SuiviBilanRepository.class);
        ApplicationEventPublisher evenements = mock(ApplicationEventPublisher.class);
        List<MesureNutrition> l = new ArrayList<>();
        for (int i = 14; i >= 0; i--) l.add(new MesureNutrition(1L, jour.minusDays(i), 900, 60.0));
        when(mesures.findByPatientIdAndDateBetweenOrderByDate(any(), any(), any())).thenReturn(l);
        when(suivis.findById(1L)).thenReturn(Optional.of(new SuiviBilan(1L)));
        BilanService service = new BilanService(mesures, suivis, mock(PlanNutritionnelRepository.class), evenements);

        service.recevoir(new MesuresRecues(1L, List.of()));
        service.recevoir(new MesuresRecues(1L, List.of()));

        verify(evenements, times(1)).publishEvent(any(NotificationEvent.class));
    }
}
