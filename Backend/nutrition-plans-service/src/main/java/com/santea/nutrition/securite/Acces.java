package com.santea.nutrition.securite;

import com.santea.nutrition.entities.PlanNutritionnel;
import com.santea.nutrition.repository.PlanNutritionnelRepository;
import com.santea.nutrition.repository.RepasPlanifieRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;

/**
 * Un patient n'atteint que ses propres plans, un nutritionniste ne modifie que les siens.
 * Le role a deja ete verifie par {@link SecurityConfig}. Un plan inconnu est refuse comme celui d'un autre.
 */
@Component
@RequiredArgsConstructor
public class Acces {

    private static final String NUMERO = Acces.class.getName() + ".numero";

    private final UtilisateurClient utilisateurs;
    private final PlanNutritionnelRepository plans;
    private final RepasPlanifieRepository repas;

    /** Nutritionnistes, coachs et administration lisent tous les patients ; un patient, seulement lui-meme. */
    public void lirePatient(Long patientId) {
        if (!professionnel()) exiger(moi().equals(patientId));
    }

    public void lireNutritionniste(Long nutritionistId) {
        if (!a("ADMIN")) exiger(moi().equals(nutritionistId));
    }

    public void lirePlan(Long planId) {
        if (!professionnel()) lirePatient(plan(planId).getPatientId());
    }

    public void modifierPlan(Long planId) {
        if (!a("ADMIN")) exigerAuteur(plan(planId));
    }

    /** On n'ecrit qu'en son propre nom : le nutritionniste comme auteur, le patient comme patient. */
    public void ecrirePour(Long patientId, Long nutritionistId) {
        if (!a("ADMIN")) exiger(moi().equals(a("NUTRITIONNISTE") ? nutritionistId : patientId));
    }

    public void lireRepas(Long repasId) {
        if (!professionnel()) lirePatient(planDuRepas(repasId).getPatientId());
    }

    public void modifierRepas(Long repasId) {
        if (!a("ADMIN")) exigerAuteur(planDuRepas(repasId));
    }

    private void exigerAuteur(PlanNutritionnel p) { ecrirePour(p.getPatientId(), p.getNutritionistId()); }

    private PlanNutritionnel plan(Long id) { return plans.findById(id).orElseThrow(Acces::refus); }

    private PlanNutritionnel planDuRepas(Long id) { return repas.planDuRepas(id).orElseThrow(Acces::refus); }

    /** Refuse un compte suspendu, quel que soit son role. */
    public void compteActif() { moi(); }

    /** Numero SANTEA de la personne connectee, demande une seule fois a user-service par requete. */
    private Long moi() {
        RequestAttributes requete = RequestContextHolder.getRequestAttributes();
        if (requete != null && requete.getAttribute(NUMERO, RequestAttributes.SCOPE_REQUEST) instanceof Long connu) return connu;
        Long numero = utilisateurs.numero(connexion().getToken().getTokenValue());
        if (requete != null) requete.setAttribute(NUMERO, numero, RequestAttributes.SCOPE_REQUEST);
        return numero;
    }

    private static boolean professionnel() { return a("NUTRITIONNISTE") || a("COACH") || a("ADMIN"); }

    private static void exiger(boolean condition) { if (!condition) throw refus(); }

    private static AccessDeniedException refus() { return new AccessDeniedException("Ces donnees appartiennent a un autre compte"); }

    private static JwtAuthenticationToken connexion() {
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        if (a instanceof JwtAuthenticationToken jeton) return jeton;
        throw new AccessDeniedException("Connexion requise");
    }

    private static boolean a(String role) {
        return connexion().getAuthorities().stream().anyMatch(x -> x.getAuthority().equals("ROLE_" + role));
    }
}
