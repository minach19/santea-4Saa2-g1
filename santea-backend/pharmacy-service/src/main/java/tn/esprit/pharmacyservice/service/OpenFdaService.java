package tn.esprit.pharmacyservice.service;

import feign.FeignException;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import tn.esprit.pharmacyservice.client.OpenFdaClient;
import tn.esprit.pharmacyservice.dto.OpenFdaResponse;
import tn.esprit.pharmacyservice.dto.RappelAlerteResponse;
import tn.esprit.pharmacyservice.entity.ProduitPharmaceutique;
import tn.esprit.pharmacyservice.exception.ServiceUnavailableException;
import tn.esprit.pharmacyservice.repository.ProduitRepository;
import tn.esprit.pharmacyservice.repository.StockRepository;

import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
@RequiredArgsConstructor
public class OpenFdaService {
    private static final Duration TTL = Duration.ofHours(12);
    private static final String DISCLAIMER = "Alerte américaine openFDA : à vérifier par le pharmacien; aucune action automatique sur le stock.";
    private final OpenFdaClient client;
    private final ProduitRepository produitRepository;
    private final StockRepository stockRepository;
    @Value("${openfda.api-key:}") private String apiKey;
    private final Map<String, CacheEntry> cache = new ConcurrentHashMap<>();

    public List<RappelAlerteResponse> rappelsEnStock() {
        Map<String, ProduitPharmaceutique> produits = new LinkedHashMap<>();
        stockRepository.findAll().stream().filter(s -> !s.isSuspendu() && s.getQuantiteDisponible() > 0)
                .forEach(s -> produitRepository.findById(s.getProduitId()).ifPresent(p -> produits.put(p.getId(), p)));
        List<RappelAlerteResponse> alerts = new ArrayList<>();
        for (ProduitPharmaceutique produit : produits.values()) {
            for (String ingredient : substances(produit)) {
                for (OpenFdaResponse.Record r : lookup(ingredient)) {
                    alerts.add(new RappelAlerteResponse(produit.getId(), produit.getNom(), ingredient,
                            r.getRecall_number(), r.getStatus(), r.getClassification(), r.getProduct_description(),
                            r.getReason_for_recall(), r.getReport_date(), r.getRecalling_firm(), DISCLAIMER));
                }
            }
        }
        return alerts;
    }

    private List<String> substances(ProduitPharmaceutique p) {
        if (p.getDci() == null || p.getDci().isBlank()) return List.of();
        return Arrays.stream(p.getDci().split(",")).map(String::trim).filter(s -> !s.isBlank()).distinct().toList();
    }

    private List<OpenFdaResponse.Record> lookup(String substance) {
        String key = substance.toLowerCase(Locale.ROOT);
        CacheEntry entry = cache.get(key);
        if (entry != null && entry.expiresAt.isAfter(Instant.now())) return entry.records;
        try {
            var response = client.searchEnforcement("product_description:\"" + escape(substance) + "\"", 100, apiKey);
            List<OpenFdaResponse.Record> found = response == null || response.getResults() == null ? List.of() : response.getResults();
            cache.put(key, new CacheEntry(found, Instant.now().plus(TTL)));
            return found;
        } catch (FeignException.NotFound noResults) {
            cache.put(key, new CacheEntry(List.of(), Instant.now().plus(TTL)));
            return List.of();
        } catch (FeignException ex) {
            throw new ServiceUnavailableException("openFDA est indisponible pour le moment");
        }
    }

    private String escape(String term) { return term.replace("\\", "\\\\").replace("\"", "\\\""); }
    private record CacheEntry(List<OpenFdaResponse.Record> records, Instant expiresAt) { }
}
