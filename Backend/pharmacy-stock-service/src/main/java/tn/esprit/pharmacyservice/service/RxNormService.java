package tn.esprit.pharmacyservice.service;

import feign.FeignException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import tn.esprit.pharmacyservice.client.RxNormClient;
import tn.esprit.pharmacyservice.dto.NormalisationRxNormResponse;
import tn.esprit.pharmacyservice.dto.RxNormDrugsResponse;
import tn.esprit.pharmacyservice.dto.RxNormIdResponse;
import tn.esprit.pharmacyservice.dto.RxNormRelatedResponse;
import tn.esprit.pharmacyservice.exception.ServiceUnavailableException;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
@RequiredArgsConstructor
public class RxNormService {
    private static final Duration CACHE_TTL = Duration.ofHours(6);
    private static final Map<String, String> NAME_ALIASES = Map.of("paracétamol", "acetaminophen", "paracetamol", "acetaminophen");
    private final RxNormClient client;
    private final Map<String, CachedResult> cache = new ConcurrentHashMap<>();

    public NormalisationRxNormResponse normaliser(String nom) {
        String key = nom == null ? "" : nom.trim().toLowerCase(Locale.ROOT);
        if (key.isBlank()) throw new IllegalArgumentException("Le nom du médicament est obligatoire");
        CachedResult cached = cache.get(key);
        if (cached != null && cached.expiresAt().isAfter(Instant.now())) return cached.result();
        String terme = NAME_ALIASES.getOrDefault(key, nom.trim());
        try {
            // Nom exact d'abord : la recherche large renvoie aussi des associations ("Ibuprofen" -> famotidine + ibuprofen)
            RxNormIdResponse exact = client.findByName(terme);
            if (exact != null && exact.idGroup() != null && exact.idGroup().rxnormId() != null) {
                for (String rxcui : exact.idGroup().rxnormId()) {
                    List<String> ingredients = ingredients(rxcui);
                    if (!ingredients.isEmpty()) {
                        var result = new NormalisationRxNormResponse(true, rxcui,
                                String.join(", ", ingredients), ingredients, false);
                        cache.put(key, new CachedResult(result, Instant.now().plus(CACHE_TTL)));
                        return result;
                    }
                }
            }
            RxNormDrugsResponse response = client.searchDrugs(terme);
            var candidates = response == null || response.getDrugGroup() == null
                    ? null : response.getDrugGroup().getConceptGroup();
            if (candidates != null) {
                for (var group : candidates) {
                    if (group.getConceptProperties() == null) continue;
                    for (var concept : group.getConceptProperties()) {
                        if (concept.getRxcui() == null || concept.getName() == null) continue;
                        List<String> ingredients = ingredients(concept.getRxcui());
                        if (!ingredients.isEmpty()) {
                            var result = new NormalisationRxNormResponse(true, concept.getRxcui(),
                                    String.join(", ", ingredients), ingredients, false);
                            cache.put(key, new CachedResult(result, Instant.now().plus(CACHE_TTL)));
                            return result;
                        }
                    }
                }
            }
            var unmatched = new NormalisationRxNormResponse(false, null, null, List.of(), true);
            cache.put(key, new CachedResult(unmatched, Instant.now().plus(CACHE_TTL)));
            return unmatched;
        } catch (FeignException ex) {
            throw new ServiceUnavailableException("RxNorm est indisponible pour le moment");
        }
    }

    private List<String> ingredients(String rxcui) {
        RxNormRelatedResponse related = client.relatedIngredients(rxcui, "IN");
        if (related == null || related.getRelatedGroup() == null || related.getRelatedGroup().getConceptGroup() == null)
            return List.of();
        return related.getRelatedGroup().getConceptGroup().stream()
                .filter(group -> "IN".equals(group.getTty()) && group.getConceptProperties() != null)
                .flatMap(group -> group.getConceptProperties().stream())
                .map(RxNormRelatedResponse.ConceptProperties::getName)
                .filter(name -> name != null && !name.isBlank()).distinct().toList();
    }

    private record CachedResult(NormalisationRxNormResponse result, Instant expiresAt) { }
}
