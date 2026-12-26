package com.santea.servicesantequotidienne.config;

import com.santea.servicesantequotidienne.entity.SymptomeList;
import com.santea.servicesantequotidienne.repository.SymptomeListRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Remplit le catalogue de symptômes au premier démarrage. Un catalogue déjà alimenté n'est jamais modifié :
 * l'administrateur garde la main sur son contenu.
 */
@Component
public class SymptomeCatalogueInitializer implements ApplicationRunner {

    static final List<SymptomeList> CATALOGUE = List.of(
            symptome("Fièvre", "Température de 38 °C ou plus."),
            symptome("Frissons", "Tremblements avec sensation de froid."),
            symptome("Fatigue", "Manque d'énergie inhabituel, même au repos."),
            symptome("Perte d'appétit", "Moins envie de manger que d'habitude."),
            symptome("Maux de tête", "Douleur au niveau du crâne, du front ou des tempes."),
            symptome("Vertiges", "Impression que tout tourne ou perte d'équilibre."),
            symptome("Troubles du sommeil", "Difficulté à s'endormir ou réveils fréquents."),
            symptome("Anxiété", "Inquiétude ou nervosité difficile à calmer."),
            symptome("Toux", "Toux sèche ou grasse."),
            symptome("Mal de gorge", "Douleur ou gêne en avalant."),
            symptome("Nez bouché ou qui coule", "Congestion ou écoulement nasal."),
            symptome("Essoufflement", "Difficulté à respirer. S'il est soudain ou au repos, appelez le 190."),
            symptome("Douleur à la poitrine", "Douleur ou serrement dans la poitrine. Si elle est forte ou persiste, appelez le 190."),
            symptome("Palpitations", "Cœur qui bat vite, fort ou irrégulièrement."),
            symptome("Nausées", "Envie de vomir."),
            symptome("Vomissements", "Rejet du contenu de l'estomac."),
            symptome("Douleurs abdominales", "Douleur ou crampes au ventre."),
            symptome("Diarrhée", "Selles liquides et fréquentes."),
            symptome("Constipation", "Selles rares ou difficiles à évacuer."),
            symptome("Ballonnements", "Ventre gonflé ou gaz."),
            symptome("Douleurs musculaires", "Courbatures ou muscles douloureux."),
            symptome("Douleurs articulaires", "Douleur ou raideur des genoux, des mains, des épaules…"),
            symptome("Mal de dos", "Douleur dans le haut ou le bas du dos."),
            symptome("Éruption cutanée", "Boutons, rougeurs ou plaques sur la peau."),
            symptome("Démangeaisons", "Envie de se gratter."),
            symptome("Jambes gonflées", "Gonflement des pieds, des chevilles ou des jambes."),
            symptome("Soif intense", "Besoin de boire plus que d'habitude."),
            symptome("Urines fréquentes", "Envies d'uriner plus nombreuses que d'habitude.")
    );

    private final SymptomeListRepository repository;

    public SymptomeCatalogueInitializer(SymptomeListRepository repository) {
        this.repository = repository;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (repository.count() == 0) {
            repository.saveAll(CATALOGUE);
        }
    }

    private static SymptomeList symptome(String nom, String description) {
        return SymptomeList.builder().nomSymptome(nom).description(description).build();
    }
}
