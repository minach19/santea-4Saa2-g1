package tn.esprit.sante.analyse.services;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.sante.analyse.clients.UserClient;
import tn.esprit.sante.analyse.dto.ResultatAnalyseRequest;
import tn.esprit.sante.analyse.dto.ResultatAnalyseResponse;
import tn.esprit.sante.analyse.dto.ResultatAnalyseUpdateRequest;
import tn.esprit.sante.analyse.dto.UserDto;
import tn.esprit.sante.analyse.entities.Analyse;
import tn.esprit.sante.analyse.entities.ResultatAnalyse;
import tn.esprit.sante.analyse.exceptions.ResourceNotFoundException;
import tn.esprit.sante.analyse.messaging.ResultatEvent;
import tn.esprit.sante.analyse.messaging.ResultatEventProducer;
import tn.esprit.sante.analyse.repositories.NotificationRepository;
import tn.esprit.sante.analyse.repositories.ResultatAnalyseRepository;

import java.util.List;

@Service
public class ResultatAnalyseService {

    private final ResultatAnalyseRepository repository;
    private final AnalyseService analyseService;
    private final UserClient userClient;
    private final ResultatEventProducer producer;
    private final NotificationRepository notifications;

    public ResultatAnalyseService(ResultatAnalyseRepository repository, AnalyseService analyseService,
                                  UserClient userClient, ResultatEventProducer producer,
                                  NotificationRepository notifications) {
        this.repository = repository;
        this.analyseService = analyseService;
        this.userClient = userClient;
        this.producer = producer;
        this.notifications = notifications;
    }

    public List<ResultatAnalyseResponse> lister(Long userId, Long analyseId) {
        return repository.rechercher(userId, analyseId).stream().map(ResultatAnalyseResponse::de).toList();
    }

    /** GET /api/analyses/{id}/resultats-analyses */
    public List<ResultatAnalyseResponse> listerParAnalyse(Long analyseId) {
        analyseService.parId(analyseId); // 404 si l'analyse n'existe pas
        return repository.findByAnalyseId(analyseId).stream().map(ResultatAnalyseResponse::de).toList();
    }

    /** Un resultat inconnu donne null, donc un refus : la reponse ne dit pas a un patient s'il existe. */
    public Long patientDuResultat(Long id) {
        return repository.findById(id).map(ResultatAnalyse::getUserId).orElse(null);
    }

    /** Detail + objet "user" (appel REST synchrone vers user-service). */
    public ResultatAnalyseResponse parId(Long id) {
        ResultatAnalyse r = trouver(id);
        UserDto user;
        try {
            user = userClient.trouverParId(r.getUserId());
        } catch (ResourceNotFoundException e) {
            user = null; // utilisateur supprime entre-temps : on renvoie quand meme le resultat (sans "user")
        }
        return ResultatAnalyseResponse.de(r, user);
    }

    public ResultatAnalyseResponse creer(ResultatAnalyseRequest req) {
        Analyse analyse = analyseService.parId(req.analyseId());  // 404 analyse inconnue
        userClient.trouverParId(req.userId());                    // 404 utilisateur inconnu, 503 user-service injoignable
        ResultatAnalyse r = new ResultatAnalyse();
        r.setValeur(req.valeur());
        r.setDateResultat(req.dateResultat());
        r.setCommentaire(req.commentaire());
        r.setUserId(req.userId());
        r.setAnalyse(analyse);
        return enregistrer(r, ResultatEvent.Type.CREE);
    }

    /** userId et analyse ne changent jamais apres la creation. */
    public ResultatAnalyseResponse modifier(Long id, ResultatAnalyseUpdateRequest req) {
        ResultatAnalyse r = trouver(id);
        r.setValeur(req.valeur());
        r.setDateResultat(req.dateResultat());
        r.setCommentaire(req.commentaire());
        return enregistrer(r, ResultatEvent.Type.MODIFIE);
    }

    @Transactional
    public void supprimer(Long id) {
        ResultatAnalyse r = trouver(id);
        notifications.supprimerParResultat(id);
        repository.delete(r);
    }

    /** Enregistre, puis previent le patient de facon asynchrone (RabbitMQ) sans faire attendre la reponse. */
    private ResultatAnalyseResponse enregistrer(ResultatAnalyse r, ResultatEvent.Type type) {
        ResultatAnalyse enregistre = repository.save(r);
        producer.publier(ResultatEvent.de(type, enregistre));
        return ResultatAnalyseResponse.de(enregistre);
    }

    private ResultatAnalyse trouver(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Resultat d'analyse " + id + " introuvable"));
    }
}
