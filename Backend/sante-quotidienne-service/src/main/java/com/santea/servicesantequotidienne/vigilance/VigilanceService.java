package com.santea.servicesantequotidienne.vigilance;

import com.santea.servicesantequotidienne.messaging.NotificationEvent;
import com.santea.servicesantequotidienne.repository.JourneeSanteRepository;
import com.santea.servicesantequotidienne.repository.SymptomeQuotidienRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.ZoneId;

@Service
public class VigilanceService {

    /** Le serveur est a l'heure UTC : sans ce fuseau, la journee du patient manquerait entre minuit et 1 h. */
    private static final ZoneId TUNIS = ZoneId.of("Africa/Tunis");
    private static final int JOURS_SANS_RAPPEL = 3;

    private final JourneeSanteRepository journees;
    private final SymptomeQuotidienRepository symptomes;
    private final SuiviVigilanceRepository suivis;
    private final ApplicationEventPublisher evenements;

    public VigilanceService(JourneeSanteRepository journees, SymptomeQuotidienRepository symptomes,
                            SuiviVigilanceRepository suivis, ApplicationEventPublisher evenements) {
        this.journees = journees;
        this.symptomes = symptomes;
        this.suivis = suivis;
        this.evenements = evenements;
    }

    @Transactional(readOnly = true)
    public Vigilance calculer(Long userId) { return calculer(userId, LocalDate.now(TUNIS)); }

    private Vigilance calculer(Long userId, LocalDate jour) {
        LocalDate debut = DetectionPrecoce.debut(jour);
        return DetectionPrecoce.analyser(journees.findByUserIdAndDateBetweenOrderByDateDesc(userId, debut, jour),
                symptomes.findByJourneeSante_UserIdAndJourneeSante_DateBetween(userId, debut, jour), jour);
    }

    /** Recalcule apres une saisie et previent le patient seulement si le niveau monte. */
    @Transactional
    public void evaluer(Long userId) {
        LocalDate jour = LocalDate.now(TUNIS);
        Vigilance v = calculer(userId, jour);
        SuiviVigilance suivi = suivis.findById(userId).orElseGet(() -> new SuiviVigilance(userId));
        boolean monte = v.niveau().compareTo(suivi.getNiveau()) > 0;
        boolean dejaPrevenu = suivi.getNiveauAlerte() != null && suivi.getNiveauAlerte().compareTo(v.niveau()) >= 0
                && suivi.getDateAlerte().isAfter(jour.minusDays(JOURS_SANS_RAPPEL));
        suivi.setNiveau(v.niveau());
        if (monte && !dejaPrevenu) {
            suivi.setNiveauAlerte(v.niveau());
            suivi.setDateAlerte(jour);
            evenements.publishEvent(alerte(userId, v));
        }
        suivis.save(suivi);
    }

    /** Aucun detail de sante : le message peut s'afficher sur un telephone verrouille. */
    private NotificationEvent alerte(Long userId, Vigilance v) {
        if (v.urgence()) return NotificationEvent.de(userId, "VIGILANCE", "Un symptôme demande votre attention",
                "S'il est présent ou s'aggrave, n'attendez pas : appelez le 190.");
        return v.niveau() == NiveauVigilance.ALERTE
                ? NotificationEvent.de(userId, "VIGILANCE", "Plusieurs changements dans votre suivi",
                    "Vos derniers jours sont différents de vos habitudes. Voyez pourquoi et prenez rendez-vous.")
                : NotificationEvent.de(userId, "VIGILANCE", "Un changement dans votre suivi",
                    "Vos derniers jours sont un peu différents de vos habitudes. Voyez pourquoi.");
    }
}
