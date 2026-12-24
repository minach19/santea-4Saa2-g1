package tn.esprit.sante.user.clients;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * Source externe des pays : fichier JSON du projet mledoze/countries (sans cle).
 * Remplace REST Countries v3.1, desactivee. Servi en text/plain, d'ou le retour String.
 */
@FeignClient(name = "restcountries", url = "${sante.external.restcountries-url}")
public interface CountryClient {

    @GetMapping("/mledoze/countries/master/countries.json")
    String tousLesPays();
}
