package tn.esprit.sante.user.clients;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

import java.util.Map;

/** API externe Kickbox : indique si un domaine fournit des emails jetables. */
@FeignClient(name = "kickbox", url = "${sante.services.kickbox}")
public interface EmailVerificationClient {

    @GetMapping("/v1/disposable/{domaine}")
    Map<String, Boolean> verifier(@PathVariable("domaine") String domaine);
}
