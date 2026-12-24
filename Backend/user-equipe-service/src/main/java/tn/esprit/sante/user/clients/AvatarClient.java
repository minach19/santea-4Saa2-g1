package tn.esprit.sante.user.clients;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;

/** API externe DiceBear : genere un avatar SVG avec les initiales. */
@FeignClient(name = "dicebear", url = "${sante.external.dicebear-url}")
public interface AvatarClient {

    @GetMapping("/9.x/initials/svg")
    String initiales(@RequestParam("seed") String seed);
}
