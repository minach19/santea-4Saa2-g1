package tn.esprit.pharmacyservice.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import tn.esprit.pharmacyservice.dto.RxNormDrugsResponse;
import tn.esprit.pharmacyservice.dto.RxNormIdResponse;
import tn.esprit.pharmacyservice.dto.RxNormRelatedResponse;

@FeignClient(name = "rxNormClient", url = "https://rxnav.nlm.nih.gov/REST")
public interface RxNormClient {
    /** Code du nom exact (search=2 : exact, puis normalise). */
    @GetMapping("/rxcui.json?search=2")
    RxNormIdResponse findByName(@RequestParam("name") String name);

    @GetMapping("/drugs.json")
    RxNormDrugsResponse searchDrugs(@RequestParam("name") String name);

    @GetMapping("/rxcui/{rxcui}/related.json")
    RxNormRelatedResponse relatedIngredients(@org.springframework.web.bind.annotation.PathVariable("rxcui") String rxcui,
                                             @RequestParam("tty") String tty);
}
