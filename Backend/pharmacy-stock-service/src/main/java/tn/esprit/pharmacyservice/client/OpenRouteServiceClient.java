package tn.esprit.pharmacyservice.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import tn.esprit.pharmacyservice.dto.OrsMatrixRequest;
import tn.esprit.pharmacyservice.dto.OrsMatrixResponse;

@FeignClient(name = "openRouteServiceClient", url = "https://api.heigit.org")
public interface OpenRouteServiceClient {
    @PostMapping("/openrouteservice/v2/matrix/driving-car")
    OrsMatrixResponse matrix(@RequestHeader("Authorization") String apiKey, @RequestBody OrsMatrixRequest request);
}
