package tn.esprit.pharmacyservice.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import tn.esprit.pharmacyservice.dto.OpenFdaResponse;

@FeignClient(name = "openFdaClient", url = "https://api.fda.gov")
public interface OpenFdaClient {
    @GetMapping("/drug/enforcement.json")
    OpenFdaResponse searchEnforcement(@RequestParam("search") String search,
                                      @RequestParam("limit") int limit,
                                      @RequestParam(value = "api_key", required = false) String apiKey);
}
