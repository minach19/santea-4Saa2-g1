package com.santea.servicesantequotidienne.securite;

import com.santea.servicesantequotidienne.repository.JourneeSanteRepository;
import com.santea.servicesantequotidienne.repository.SymptomeQuotidienRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;

/** Un patient n'atteint que ses propres donnees. Le role a deja ete verifie par {@link SecurityConfig}. */
@Component
public class Acces {

    private final UtilisateurClient utilisateurs;
    private final JourneeSanteRepository journees;
    private final SymptomeQuotidienRepository symptomes;

    public Acces(UtilisateurClient utilisateurs, JourneeSanteRepository journees, SymptomeQuotidienRepository symptomes) {
        this.utilisateurs = utilisateurs;
        this.journees = journees;
        this.symptomes = symptomes;
    }

    /** Les soignants lisent tous les suivis ; un patient, seulement le sien. */
    public void lire(Long patientId) {
        if (!a("MEDECIN") && !a("NUTRITIONNISTE") && !a("ADMIN")) soi(patientId);
    }

    public void soi(Long patientId) {
        if (patientId == null || !patientId.equals(utilisateurs.numero(connexion().getToken().getTokenValue())))
            throw new AccessDeniedException("Ces donnees appartiennent a un autre patient");
    }

    /** Une journee inconnue est refusee comme celle d'un autre : la reponse ne dit pas si elle existe. */
    public void saJournee(Long journeeId) {
        soi(journeeId == null ? null : journees.findById(journeeId).map(j -> j.getUserId()).orElse(null));
    }

    public void sonSymptome(Long id) {
        soi(symptomes.proprietaire(id).orElse(null));
    }

    private static JwtAuthenticationToken connexion() {
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        if (a instanceof JwtAuthenticationToken jeton) return jeton;
        throw new AccessDeniedException("Connexion requise");
    }

    private static boolean a(String role) {
        return connexion().getAuthorities().stream().anyMatch(x -> x.getAuthority().equals("ROLE_" + role));
    }
}
