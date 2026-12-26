package tn.esprit.pharmacyservice.service;

import feign.FeignException;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import tn.esprit.pharmacyservice.client.OpenRouteServiceClient;
import tn.esprit.pharmacyservice.dto.*;
import tn.esprit.pharmacyservice.entity.PharmacyLocation;
import tn.esprit.pharmacyservice.entity.StockPharmacie;
import tn.esprit.pharmacyservice.exception.ResourceNotFoundException;
import tn.esprit.pharmacyservice.repository.PharmacyLocationRepository;
import tn.esprit.pharmacyservice.repository.StockRepository;

import java.util.*;

@Service
@RequiredArgsConstructor
public class PharmacieProcheService {
    private final PharmacyLocationRepository locationRepository;
    private final StockRepository stockRepository;
    private final OpenRouteServiceClient orsClient;
    @Value("${ors.api-key:}") private String apiKey;

    public PharmacyLocation enregistrer(PharmacyLocationRequest req) {
        return locationRepository.save(PharmacyLocation.builder().pharmacyId(req.getPharmacyId())
                .latitude(req.getLatitude()).longitude(req.getLongitude()).build());
    }

    public List<PharmacieProcheResponse> proches(String produitId, double lat, double lon) {
        List<StockPharmacie> stocks = stockRepository.findByProduitId(produitId).stream()
                .filter(s -> !s.isSuspendu() && s.getQuantiteDisponible() > 0).toList();
        List<PharmacyLocation> locations = stocks.stream().map(s -> locationRepository.findById(s.getPharmacyId()).orElse(null))
                .filter(Objects::nonNull).toList();
        Map<String, PharmacyLocation> byId = new HashMap<>(); locations.forEach(l -> byId.put(l.getPharmacyId(), l));
        Map<String, double[]> routes = routeMetrics(lat, lon, locations);
        List<PharmacieProcheResponse> result = new ArrayList<>();
        for (StockPharmacie stock : stocks) {
            PharmacyLocation location = byId.get(stock.getPharmacyId());
            if (location == null) continue;
            double[] metric = routes.get(location.getPharmacyId());
            boolean routed = metric != null;
            result.add(new PharmacieProcheResponse(stock.getPharmacyId(), stock.getId(), stock.getQuantiteDisponible(),
                    location.getLatitude(), location.getLongitude(), routed ? metric[0] : haversine(lat, lon, location.getLatitude(), location.getLongitude()),
                    routed ? metric[1] : null, routed ? "OPENROUTESERVICE" : "VOL_OISEAU"));
        }
        result.sort(Comparator.comparingDouble(PharmacieProcheResponse::distanceMetres)
                .thenComparing(r -> r.dureeSecondes() == null ? Double.MAX_VALUE : r.dureeSecondes()));
        return result;
    }

    private Map<String, double[]> routeMetrics(double lat, double lon, List<PharmacyLocation> locations) {
        if (apiKey == null || apiKey.isBlank() || locations.isEmpty()) return Map.of();
        List<List<Double>> coords = new ArrayList<>(); coords.add(List.of(lon, lat));
        locations.forEach(l -> coords.add(List.of(l.getLongitude(), l.getLatitude())));
        List<String> destinations = new ArrayList<>();
        for (int i = 0; i < locations.size(); i++) destinations.add(String.valueOf(i + 1));
        try {
            OrsMatrixResponse response = orsClient.matrix(apiKey,
                    new OrsMatrixRequest(coords, List.of("0"), destinations, List.of("distance", "duration"), "m"));
            Map<String, double[]> values = new HashMap<>();
            List<Double> distances = response.getDistances().get(0), durations = response.getDurations().get(0);
            for (int i = 0; i < locations.size(); i++) {
                if (distances.get(i) != null && durations.get(i) != null)
                    values.put(locations.get(i).getPharmacyId(), new double[]{distances.get(i), durations.get(i)});
            }
            return values;
        } catch (FeignException | NullPointerException | IndexOutOfBoundsException ex) { return Map.of(); }
    }

    private double haversine(double lat1, double lon1, double lat2, double lon2) {
        double r = 6_371_000, dLat = Math.toRadians(lat2-lat1), dLon = Math.toRadians(lon2-lon1);
        double a = Math.sin(dLat/2)*Math.sin(dLat/2) + Math.cos(Math.toRadians(lat1))*Math.cos(Math.toRadians(lat2))*Math.sin(dLon/2)*Math.sin(dLon/2);
        return r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    }
}
