package com.santea.nutrition.bilan;

import com.santea.nutrition.entities.PlanNutritionnel;
import com.santea.nutrition.enums.StatutPlan;
import com.santea.nutrition.messaging.NotificationEvent;
import com.santea.nutrition.repository.PlanNutritionnelRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Comparator;

@Service
@RequiredArgsConstructor
@Transactional
public class BilanService {

    private static final ZoneId TUNIS = ZoneId.of("Africa/Tunis");
    private static final int JOURS_SANS_RAPPEL = 7;

    private final MesureNutritionRepository mesures;
    private final SuiviBilanRepository suivis;
    private final PlanNutritionnelRepository plans;
    private final ApplicationEventPublisher evenements;

    @Transactional(readOnly = true)
    public Bilan bilan(Long patientId) { return calculer(patientId, LocalDate.now(TUNIS)); }

    private Bilan calculer(Long patientId, LocalDate jour) {
        PlanNutritionnel actif = plans.findByPatientId(patientId).stream()
                .filter(p -> p.getStatut() == StatutPlan.ACTIF && !p.getDateDebut().isAfter(jour) && !p.getDateFin().isBefore(jour))
                .max(Comparator.comparing(PlanNutritionnel::getDateDebut).thenComparing(PlanNutritionnel::getId)).orElse(null);
        return CalculBilan.calculer(mesures.findByPatientIdAndDateBetweenOrderByDate(patientId,
                jour.minusDays(CalculBilan.JOURS - 1L), jour), actif, jour);
    }

    /** Remplace les mesures du patient par celles recues, puis le previent seulement si la situation se degrade. */
    public void recevoir(MesuresRecues recues) {
        mesures.effacer(recues.patientId());
        mesures.saveAll(recues.jours().stream()
                .map(j -> new MesureNutrition(recues.patientId(), j.date(), j.calories(), j.poids())).toList());
        LocalDate jour = LocalDate.now(TUNIS);
        Bilan.Statut statut = calculer(recues.patientId(), jour).statut();
        SuiviBilan suivi = suivis.findById(recues.patientId()).orElseGet(() -> new SuiviBilan(recues.patientId()));
        boolean dejaPrevenu = suivi.getStatutNotifie() != null && suivi.getStatutNotifie().compareTo(statut) >= 0
                && suivi.getDateNotification().isAfter(jour.minusDays(JOURS_SANS_RAPPEL));
        if (statut.compareTo(Bilan.Statut.A_AJUSTER) >= 0 && statut.compareTo(suivi.getStatut()) > 0 && !dejaPrevenu) {
            suivi.setStatutNotifie(statut);
            suivi.setDateNotification(jour);
            // Aucun chiffre : le message peut s'afficher sur un telephone verrouille.
            evenements.publishEvent(NotificationEvent.de(recues.patientId(), "NUTRITION_BILAN",
                    statut == Bilan.Statut.ALERTE ? "Votre bilan nutritionnel demande votre attention" : "Votre bilan nutritionnel a changé",
                    statut == Bilan.Statut.ALERTE ? "Ouvrez votre bilan et parlez-en vite à un professionnel."
                            : "Un point est à ajuster. Ouvrez votre bilan pour voir pourquoi."));
        }
        suivi.setStatut(statut);
        suivis.save(suivi);
    }
}
