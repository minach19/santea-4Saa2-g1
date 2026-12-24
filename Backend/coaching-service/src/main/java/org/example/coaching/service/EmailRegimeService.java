package org.example.coaching.service;

import feign.FeignException;
import lombok.extern.slf4j.Slf4j;
import org.example.coaching.client.UserClient;
import org.example.coaching.dto.ContactProfessionnel;
import org.example.coaching.dto.PlanNutritionnelResponse;
import org.example.coaching.dto.RepasPlanifieResponse;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

import java.util.Comparator;
import java.util.List;
import java.util.Objects;

/**
 * Repond par email au nutritionniste : regime recu de Nutrition et programme sportif adapte.
 * Destinataire lu dans User Service (OpenFeign). Un echec d'envoi n'annule jamais l'adaptation.
 */
@Slf4j
@Service
public class EmailRegimeService {

    /** Programme adapte, tel qu'il apparait dans l'email (pas d'entite JPA hors transaction). */
    public record LigneProgramme(Long id, String titre, String objectifSportif, String niveau, String statut) {
    }

    /** Resultat de l'envoi : enregistre avec l'adaptation. */
    public record Resultat(boolean envoye, String destinataire) {
        static final Resultat NON_ENVOYE = new Resultat(false, null);
    }

    private final ObjectProvider<JavaMailSender> mailSender;
    private final UserClient userClient;
    private final boolean actif;
    private final String expediteur;
    private final String redirection;

    public EmailRegimeService(ObjectProvider<JavaMailSender> mailSender,
                              UserClient userClient,
                              @Value("${coaching.mail.enabled:false}") boolean actif,
                              @Value("${coaching.mail.expediteur:}") String expediteur,
                              @Value("${coaching.mail.redirection:}") String redirection) {
        this.mailSender = mailSender;
        this.userClient = userClient;
        this.actif = actif;
        this.expediteur = expediteur;
        this.redirection = redirection;
    }

    public Resultat envoyer(PlanNutritionnelResponse plan, RegleAdaptation.Adaptation adaptation,
                            List<LigneProgramme> programmes, String origine) {
        if (!actif) {
            log.info("Email non envoye (coaching.mail.enabled=false) : plan={}", plan.id());
            return Resultat.NON_ENVOYE;
        }
        JavaMailSender sender = mailSender.getIfAvailable();
        if (sender == null || expediteur.isBlank() || plan.nutritionistId() == null) {
            log.warn("Email non envoye : serveur mail, expediteur ou nutritionniste absent (plan={})", plan.id());
            return Resultat.NON_ENVOYE;
        }

        ContactProfessionnel nutritionniste;
        try {
            nutritionniste = userClient.contact(plan.nutritionistId());
        } catch (FeignException e) {
            log.warn("Contact du nutritionniste {} indisponible (statut {}) : email non envoye",
                    plan.nutritionistId(), e.status());
            return Resultat.NON_ENVOYE;
        }
        if (nutritionniste == null || nutritionniste.email() == null || nutritionniste.email().isBlank()) {
            log.warn("Nutritionniste {} sans adresse email : email non envoye", plan.nutritionistId());
            return Resultat.NON_ENVOYE;
        }

        String destinataire = redirection.isBlank() ? nutritionniste.email() : redirection;
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(expediteur);
        message.setTo(destinataire);
        message.setSubject(sujet(plan, origine));
        message.setText(contenu(plan, adaptation, programmes, origine, nutritionniste,
                redirection.isBlank() ? null : nutritionniste.email()));
        try {
            sender.send(message);
            log.info("Email envoye au nutritionniste {} ({}) : plan={} programmes={}",
                    nutritionniste.id(), destinataire, plan.id(), programmes.size());
            return new Resultat(true, destinataire);
        } catch (MailException e) {
            log.error("Echec d'envoi de l'email (plan={}) : {}", plan.id(), e.getMessage());
            return Resultat.NON_ENVOYE;
        }
    }

    static String sujet(PlanNutritionnelResponse plan, String origine) {
        return "[SANTEA Coaching] Programme sportif adapte au plan \"" + plan.titre()
                + "\" (patient n° " + plan.patientId() + ", " + origine + ")";
    }

    static String contenu(PlanNutritionnelResponse plan, RegleAdaptation.Adaptation adaptation,
                          List<LigneProgramme> programmes, String origine,
                          ContactProfessionnel nutritionniste, String destinataireReel) {
        StringBuilder t = new StringBuilder();
        if (destinataireReel != null) {
            t.append("(Mode demonstration : ce message est destine a ").append(destinataireReel).append(")\n\n");
        }
        t.append("Bonjour ").append(nom(nutritionniste)).append(",\n\n");
        t.append("Le service Coaching de SANTEA a pris en compte votre plan nutritionnel (")
                .append(origine).append(") et a adapte le programme sportif du patient n° ")
                .append(plan.patientId()).append(".\n\n");

        t.append("1. REGIME ALIMENTAIRE RECU DE NUTRITION\n");
        t.append("- Plan : ").append(plan.titre()).append(" (n° ").append(plan.id()).append(", statut ")
                .append(plan.statut()).append(")\n");
        t.append("- Objectif nutritionnel : ").append(texte(plan.objectifNutritionnel())).append('\n');
        t.append("- Periode : du ").append(plan.dateDebut()).append(" au ").append(plan.dateFin()).append('\n');
        List<RepasPlanifieResponse> repas = plan.repas() == null ? List.of()
                : plan.repas().stream().filter(Objects::nonNull)
                .sorted(Comparator.comparing(RepasPlanifieResponse::heurePrevue,
                        Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();
        if (repas.isEmpty()) {
            t.append("- Repas : aucun repas planifie pour l'instant\n");
        } else {
            t.append("- Repas :\n");
            for (RepasPlanifieResponse r : repas) {
                t.append("    * ").append(texte(r.typeRepas())).append(" - ").append(r.nomRepas());
                if (r.heurePrevue() != null) {
                    t.append(" a ").append(r.heurePrevue());
                }
                if (r.caloriesEstimees() != null) {
                    t.append(" (").append(r.caloriesEstimees()).append(" kcal)");
                }
                t.append('\n');
            }
        }
        if (adaptation.caloriesJournalieres() != null) {
            t.append("- Total : ").append(adaptation.caloriesJournalieres()).append(" kcal par jour\n");
        }

        t.append("\n2. ADAPTATION DU PROGRAMME SPORTIF\n");
        t.append("- Objectif retenu : ").append(libelle(adaptation)).append('\n');
        t.append("- Intensite conseillee : ").append(adaptation.intensite()).append('\n');
        t.append("- Seances par semaine : ").append(adaptation.seancesParSemaine()).append('\n');
        t.append("- Consigne : ").append(adaptation.recommandation()).append('\n');

        t.append("\n3. PROGRAMMES CONCERNES\n");
        if (programmes.isEmpty()) {
            t.append("Le patient n'a pas encore de programme sportif en preparation ou en cours : ")
                    .append("l'adaptation sera appliquee des que le coach en creera un.\n");
        } else {
            for (LigneProgramme p : programmes) {
                t.append("- Programme n° ").append(p.id()).append(" \"").append(p.titre()).append("\" : ")
                        .append(p.objectifSportif()).append(" (niveau ").append(p.niveau())
                        .append(", ").append(p.statut()).append(")\n");
            }
        }

        t.append("\nLes seances deja planifiees par le coach sont conservees ; l'adaptation est affichee ")
                .append("dans le detail de chaque programme de l'espace coach.\n\n");
        t.append("Cordialement,\nService Coaching - SANTEA\n(message automatique, merci de ne pas y repondre)\n");
        return t.toString();
    }

    private static String nom(ContactProfessionnel c) {
        String nom = ((c.prenom() == null ? "" : c.prenom()) + " " + (c.nom() == null ? "" : c.nom())).trim();
        return nom.isEmpty() ? "Madame, Monsieur" : nom;
    }

    private static String libelle(RegleAdaptation.Adaptation a) {
        return switch (a.categorie()) {
            case PERTE_DE_POIDS -> "perte de poids";
            case PRISE_DE_MASSE -> "prise de masse";
            case SANTE_METABOLIQUE -> "sante metabolique (glycemie, tension)";
            case EQUILIBRE -> "equilibre / maintien";
        };
    }

    private static String texte(String valeur) {
        return valeur == null || valeur.isBlank() ? "non precise" : valeur;
    }
}
