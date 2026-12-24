package tn.esprit.sante.analyse.services;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.AmqpException;
import org.springframework.stereotype.Service;
import tn.esprit.sante.analyse.entities.Analyse;
import tn.esprit.sante.analyse.entities.Bilan;
import tn.esprit.sante.analyse.entities.LigneBilan;
import tn.esprit.sante.analyse.entities.ResultatAnalyse;
import tn.esprit.sante.analyse.exceptions.ResourceNotFoundException;
import tn.esprit.sante.analyse.exceptions.ServiceIndisponibleException;
import tn.esprit.sante.analyse.messaging.BilanProducer;
import tn.esprit.sante.analyse.repositories.BilanRepository;
import tn.esprit.sante.analyse.repositories.ResultatAnalyseRepository;

import java.util.Comparator;
import java.util.DoubleSummaryStatistics;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Traitement asynchrone d'analyse-service : demander() enregistre la demande et rend la main tout de suite,
 * calculer() est execute plus tard par le consommateur RabbitMQ.
 */
@Service
public class BilanService {

    private static final Logger log = LoggerFactory.getLogger(BilanService.class);

    private final BilanRepository bilans;
    private final ResultatAnalyseRepository resultats;
    private final BilanProducer producer;

    public BilanService(BilanRepository bilans, ResultatAnalyseRepository resultats, BilanProducer producer) {
        this.bilans = bilans;
        this.resultats = resultats;
        this.producer = producer;
    }

    /** Etape 1, synchrone et courte : bilan EN_ATTENTE en base, message dans la file. */
    public Bilan demander(Long userId) {
        Bilan bilan = bilans.save(new Bilan(userId));
        try {
            producer.demander(bilan.getId());
        } catch (AmqpException e) {
            log.warn("Demande de bilan {} non envoyee : {}", bilan.getId(), e.getMessage());
            bilan.echouer();
            bilans.save(bilan);
            throw new ServiceIndisponibleException("La file des bilans est indisponible, reessayez plus tard");
        }
        log.info("Bilan {} mis en file", bilan.getId());
        return bilan;
    }

    /** Etape 2, asynchrone : appelee par BilanConsumer. Un message recu deux fois ne recalcule rien. */
    public void calculer(Long bilanId) {
        Bilan bilan = bilans.findById(bilanId).orElse(null);
        if (bilan == null || bilan.getStatut() == Bilan.Statut.TERMINE) return;
        try {
            bilan.terminer(lignes(resultats.rechercher(bilan.getUserId(), null)));
            bilans.save(bilan);
            log.info("Bilan {} termine : {} analyse(s)", bilanId, bilan.getLignes().size());
        } catch (RuntimeException e) {
            bilan.echouer();
            bilans.save(bilan);
            throw e; // RabbitMQ refait un essai, puis envoie le message dans la DLQ
        }
    }

    public List<Bilan> lister(Long userId) { return bilans.findTop10ByUserIdOrderByIdDesc(userId); }

    public Bilan parId(Long id, Long userId) {
        return bilans.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Bilan " + id + " introuvable"));
    }

    /** Une ligne par analyse, par ordre alphabetique. */
    static List<LigneBilan> lignes(List<ResultatAnalyse> resultats) {
        Map<Long, List<ResultatAnalyse>> parAnalyse = resultats.stream()
                .collect(Collectors.groupingBy(r -> r.getAnalyse().getId()));
        return parAnalyse.values().stream().map(BilanService::ligne)
                .sorted(Comparator.comparing(LigneBilan::getAnalyse, String.CASE_INSENSITIVE_ORDER)).toList();
    }

    private static LigneBilan ligne(List<ResultatAnalyse> resultats) {
        List<ResultatAnalyse> tries = resultats.stream()
                .sorted(Comparator.comparing(ResultatAnalyse::getDateResultat).thenComparing(ResultatAnalyse::getId)).toList();
        DoubleSummaryStatistics stats = tries.stream().mapToDouble(ResultatAnalyse::getValeur).summaryStatistics();
        ResultatAnalyse dernier = tries.get(tries.size() - 1);
        Double variation = tries.size() < 2 ? null
                : arrondi(dernier.getValeur() - tries.get(tries.size() - 2).getValeur());
        Analyse a = dernier.getAnalyse();
        return new LigneBilan(a.getNom(), a.getUnite(), tries.size(), stats.getMin(), stats.getMax(),
                arrondi(stats.getAverage()), dernier.getValeur(), dernier.getDateResultat(), variation);
    }

    private static double arrondi(double v) { return Math.round(v * 100) / 100.0; }
}
