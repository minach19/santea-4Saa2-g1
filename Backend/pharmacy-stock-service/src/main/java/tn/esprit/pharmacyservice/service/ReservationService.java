package tn.esprit.pharmacyservice.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;
import tn.esprit.pharmacyservice.dto.ReservationRequest;
import tn.esprit.pharmacyservice.dto.UserDto;
import tn.esprit.pharmacyservice.entity.Reservation;
import tn.esprit.pharmacyservice.entity.StatutDisponibilite;
import tn.esprit.pharmacyservice.entity.StatutReservation;
import tn.esprit.pharmacyservice.entity.StockPharmacie;
import tn.esprit.pharmacyservice.exception.ConflictException;
import tn.esprit.pharmacyservice.exception.ForbiddenException;
import tn.esprit.pharmacyservice.exception.ResourceNotFoundException;
import tn.esprit.pharmacyservice.messaging.ReservationEventPublisher;
import tn.esprit.pharmacyservice.messaging.StockEventPublisher;
import tn.esprit.pharmacyservice.repository.ReservationRepository;
import tn.esprit.pharmacyservice.repository.StockRepository;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Reservation d'un produit par un patient.
 * <ol>
 *   <li>POST : Pharmacy verifie le patient aupres de User (OpenFeign), enregistre la demande EN_ATTENTE
 *       et publie ReservationRequested ;</li>
 *   <li>le consommateur de ReservationRequested reserve le stock de facon atomique : CONFIRMEE
 *       (StockUpdated + ReservationConfirmed) ou REFUSEE (ReservationRejected) ;</li>
 *   <li>le pharmacien marque la reservation RETIREE ; le patient peut l'ANNULER (le stock est rendu).</li>
 * </ol>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ReservationService {

    public static final String STOCK_INTROUVABLE = "STOCK_INTROUVABLE";
    public static final String STOCK_INDISPONIBLE = "STOCK_INDISPONIBLE";
    public static final String STOCK_INSUFFISANT = "STOCK_INSUFFISANT";

    private final ReservationRepository reservationRepository;
    private final StockRepository stockRepository;
    private final StockService stockService;
    private final MongoTemplate mongoTemplate;
    private final ReservationEventPublisher reservationEvents;
    private final StockEventPublisher stockEvents;

    // ---------- patient ----------

    public Reservation creer(ReservationRequest req, String authorization) {
        UserDto patient = stockService.verifierPatient(authorization);
        StockPharmacie stock = stockRepository.findById(req.getStockId())
                .orElseThrow(() -> new ResourceNotFoundException("Stock introuvable : " + req.getStockId()));
        if (stock.isSuspendu()) {
            throw new ConflictException("Ce stock n'est pas disponible a la reservation");
        }
        Reservation r = reservationRepository.save(Reservation.builder()
                .patientId(patient.getId())
                .produitId(stock.getProduitId())
                .stockId(stock.getId())
                .pharmacyId(stock.getPharmacyId())
                .quantite(req.getQuantite())
                .statut(StatutReservation.EN_ATTENTE)
                .dateDemande(LocalDateTime.now())
                .build());
        // Publication apres l'enregistrement : le stock est reserve de facon asynchrone
        reservationEvents.demandee(r, stock.getPharmacienId());
        return r;
    }

    public List<Reservation> mesReservations(String authorization) {
        UserDto patient = stockService.verifierPatient(authorization);
        return reservationRepository.findByPatientIdOrderByDateDemandeDesc(patient.getId());
    }

    /**
     * Le patient annule sa reservation EN_ATTENTE ou CONFIRMEE (le stock d'une reservation confirmee est rendu).
     * Le changement de statut est atomique : si la demande est traitee au meme instant par le consommateur
     * RabbitMQ, l'annulation porte sur le nouveau statut et le stock n'est jamais perdu.
     */
    public Reservation annuler(String id, String authorization) {
        UserDto patient = stockService.verifierPatient(authorization);
        Reservation r = parId(id);
        if (!r.getPatientId().equals(patient.getId())) {
            throw new ForbiddenException("Cette reservation appartient a un autre patient");
        }
        if (r.getStatut() != StatutReservation.EN_ATTENTE && r.getStatut() != StatutReservation.CONFIRMEE) {
            throw new ConflictException("Impossible d'annuler une reservation " + r.getStatut());
        }
        Reservation annulee = changerStatut(id, StatutReservation.EN_ATTENTE, StatutReservation.ANNULEE, null);
        if (annulee != null) {
            return annulee; // pas encore traitee : aucun stock a rendre
        }
        annulee = changerStatut(id, StatutReservation.CONFIRMEE, StatutReservation.ANNULEE, null);
        if (annulee == null) {
            throw new ConflictException("La reservation vient d'etre traitee : rechargez la page");
        }
        rendreAuStock(annulee.getStockId(), annulee.getQuantite());
        return annulee;
    }

    // ---------- pharmacien ----------

    public List<Reservation> reservationsDeLaPharmacie(String pharmacyId, String authorization) {
        stockService.verifierPharmacien(authorization);
        return reservationRepository.findByPharmacyIdOrderByDateDemandeDesc(pharmacyId);
    }

    public Reservation marquerRetiree(String id, String authorization) {
        stockService.verifierPharmacien(authorization);
        Reservation r = parId(id);
        if (r.getStatut() != StatutReservation.CONFIRMEE) {
            throw new ConflictException("Seule une reservation confirmee peut etre retiree");
        }
        Reservation retiree = changerStatut(id, StatutReservation.CONFIRMEE, StatutReservation.RETIREE, null);
        if (retiree == null) {
            throw new ConflictException("Seule une reservation confirmee peut etre retiree");
        }
        return retiree;
    }

    // ---------- traitement asynchrone (consommateur ReservationRequested) ----------

    /**
     * Reserve le stock pour une demande EN_ATTENTE. Une reservation deja traitee ou annulee est ignoree.
     * <ul>
     *   <li>la decrementation est atomique (findAndModify avec quantite suffisante) : deux reservations
     *       simultanees ne peuvent pas prendre le meme stock ;</li>
     *   <li>le statut de disponibilite est ensuite recalcule par des mises a jour ciblees, sans reecrire
     *       tout le stock : une autre reservation simultanee ne peut pas etre effacee ;</li>
     *   <li>la reservation ne passe CONFIRMEE que si elle est encore EN_ATTENTE ; si le patient l'a annulee
     *       entre-temps, le stock est rendu.</li>
     * </ul>
     */
    public void traiterDemande(String reservationId) {
        Reservation r = reservationRepository.findById(reservationId).orElse(null);
        if (r == null || r.getStatut() != StatutReservation.EN_ATTENTE) {
            log.info("Reservation {} absente ou deja traitee : rien a faire", reservationId);
            return;
        }
        StockPharmacie stock = mongoTemplate.findAndModify(
                new Query(Criteria.where("_id").is(r.getStockId())
                        .and("quantiteDisponible").gte(r.getQuantite())
                        .and("suspendu").ne(true)),
                new Update().inc("quantiteDisponible", -r.getQuantite()),
                FindAndModifyOptions.options().returnNew(true),
                StockPharmacie.class);
        if (stock == null) {
            Reservation refusee = changerStatut(reservationId, StatutReservation.EN_ATTENTE,
                    StatutReservation.REFUSEE, motifRefus(r));
            if (refusee != null) {
                reservationEvents.refusee(refusee);
            }
            return;
        }
        Reservation confirmee = changerStatut(reservationId, StatutReservation.EN_ATTENTE,
                StatutReservation.CONFIRMEE, null);
        if (confirmee == null) {
            log.info("Reservation {} annulee pendant son traitement : stock rendu", reservationId);
            rendreAuStock(r.getStockId(), r.getQuantite());
            return;
        }
        synchroniserDisponibilite(stock.getId());
        publierStock(stock.getId());
        reservationEvents.confirmee(confirmee);
    }

    private String motifRefus(Reservation r) {
        return stockRepository.findById(r.getStockId())
                .map(s -> s.isSuspendu() ? STOCK_INDISPONIBLE : STOCK_INSUFFISANT)
                .orElse(STOCK_INTROUVABLE);
    }

    /** Rend la quantite au stock (increment atomique) puis met a jour sa disponibilite. */
    private void rendreAuStock(String stockId, int quantite) {
        StockPharmacie stock = mongoTemplate.findAndModify(
                new Query(Criteria.where("_id").is(stockId)),
                new Update().inc("quantiteDisponible", quantite),
                FindAndModifyOptions.options().returnNew(true),
                StockPharmacie.class);
        if (stock != null) {
            synchroniserDisponibilite(stockId);
            publierStock(stockId);
        }
    }

    /**
     * Recalcule le statut de disponibilite d'apres la quantite actuellement en base (0 : rupture,
     * 10 ou moins : stock faible), par trois mises a jour conditionnelles. Seul le statut et la date
     * changent : la quantite n'est jamais reecrite, donc aucune modification concurrente n'est perdue.
     */
    void synchroniserDisponibilite(String stockId) {
        LocalDateTime maintenant = LocalDateTime.now();
        mongoTemplate.updateFirst(
                new Query(Criteria.where("_id").is(stockId).and("quantiteDisponible").lte(0)),
                new Update().set("statutDisponibilite", StatutDisponibilite.RUPTURE).set("dateMiseAJour", maintenant),
                StockPharmacie.class);
        mongoTemplate.updateFirst(
                new Query(Criteria.where("_id").is(stockId).and("quantiteDisponible").gt(0).lte(10)),
                new Update().set("statutDisponibilite", StatutDisponibilite.STOCK_FAIBLE).set("dateMiseAJour", maintenant),
                StockPharmacie.class);
        mongoTemplate.updateFirst(
                new Query(Criteria.where("_id").is(stockId).and("quantiteDisponible").gt(10)),
                new Update().set("statutDisponibilite", StatutDisponibilite.DISPONIBLE).set("dateMiseAJour", maintenant),
                StockPharmacie.class);
    }

    /** Publie StockUpdated avec l'etat relu en base (quantite et statut a jour). */
    private void publierStock(String stockId) {
        stockRepository.findById(stockId).ifPresent(stockEvents::publishStockUpdated);
    }

    /**
     * Passe la reservation de « attendu » a « nouveau » de facon atomique ; null si son statut
     * n'est plus « attendu » (traitee ou annulee entre-temps).
     */
    private Reservation changerStatut(String id, StatutReservation attendu, StatutReservation nouveau, String motif) {
        Update update = new Update().set("statut", nouveau).set("dateTraitement", LocalDateTime.now());
        if (motif != null) {
            update.set("motifRefus", motif);
        }
        return mongoTemplate.findAndModify(
                new Query(Criteria.where("_id").is(id).and("statut").is(attendu)),
                update,
                FindAndModifyOptions.options().returnNew(true),
                Reservation.class);
    }

    private Reservation parId(String id) {
        return reservationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Reservation introuvable : " + id));
    }
}
