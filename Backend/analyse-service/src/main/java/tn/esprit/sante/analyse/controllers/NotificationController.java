package tn.esprit.sante.analyse.controllers;

import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.sante.analyse.clients.UserClient;
import tn.esprit.sante.analyse.dto.AppareilRequest;
import tn.esprit.sante.analyse.dto.PushConfig;
import tn.esprit.sante.analyse.entities.Notification;
import tn.esprit.sante.analyse.services.FirebaseService;
import tn.esprit.sante.analyse.services.NotificationService;

import java.util.List;

/** Notifications de l'utilisateur connecte : son identite vient de user-service, qui verifie le jeton. Jamais d'id dans l'URL. */
@RestController
@RequestMapping("/api/notifications")
@Tag(name = "Notifications")
public class NotificationController {

    private final NotificationService service;
    private final FirebaseService firebase;
    private final UserClient userClient;

    public NotificationController(NotificationService service, FirebaseService firebase, UserClient userClient) {
        this.service = service;
        this.firebase = firebase;
        this.userClient = userClient;
    }

    @GetMapping
    public List<Notification> lister() { return service.lister(moi()); }

    @PutMapping("/lues")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void toutLire() { service.marquerLues(moi(), null); }

    @PutMapping("/{id}/lue")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void lire(@PathVariable Long id) { service.marquerLues(moi(), id); }

    @GetMapping("/push")
    public PushConfig config() { return firebase.config(); }

    @PostMapping("/push/abonnement")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void abonner(@Valid @RequestBody AppareilRequest req) { service.abonner(moi(), req.jeton()); }

    @PostMapping("/push/desabonnement")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void desabonner(@Valid @RequestBody AppareilRequest req) { service.desabonner(moi(), req.jeton()); }

    private Long moi() { return userClient.moi().id(); }
}
