package tn.esprit.pharmacyservice;

import org.bson.Document;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import tn.esprit.pharmacyservice.dto.ReservationRequest;
import tn.esprit.pharmacyservice.dto.UserDto;
import tn.esprit.pharmacyservice.entity.Reservation;
import tn.esprit.pharmacyservice.entity.StatutDisponibilite;
import tn.esprit.pharmacyservice.entity.StatutReservation;
import tn.esprit.pharmacyservice.entity.StockPharmacie;
import tn.esprit.pharmacyservice.exception.ConflictException;
import tn.esprit.pharmacyservice.exception.ForbiddenException;
import tn.esprit.pharmacyservice.messaging.ReservationEventPublisher;
import tn.esprit.pharmacyservice.messaging.StockEventPublisher;
import tn.esprit.pharmacyservice.repository.ReservationRepository;
import tn.esprit.pharmacyservice.repository.StockRepository;
import tn.esprit.pharmacyservice.service.ReservationService;
import tn.esprit.pharmacyservice.service.StockService;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/**
 * Reservations : sans base. MongoTemplate est simule pour la reservation « en base » :
 * un changement de statut ne reussit que si le statut attendu est encore le statut en base.
 */
class ReservationServiceTest {

    private ReservationRepository reservations;
    private StockRepository stocks;
    private StockService stockService;
    private MongoTemplate mongo;
    private ReservationEventPublisher reservationEvents;
    private StockEventPublisher stockEvents;
    private ReservationService service;

    /** Etat de la reservation « en base ». */
    private Reservation enBase;
    /** Action simulee pendant la decrementation du stock (ex. annulation concurrente). */
    private Runnable pendantDecrementation = () -> { };

    @BeforeEach
    void setUp() {
        reservations = mock(ReservationRepository.class);
        stocks = mock(StockRepository.class);
        stockService = mock(StockService.class);
        mongo = mock(MongoTemplate.class);
        reservationEvents = mock(ReservationEventPublisher.class);
        stockEvents = mock(StockEventPublisher.class);
        service = new ReservationService(reservations, stocks, stockService, mongo, reservationEvents, stockEvents);
        when(reservations.save(any(Reservation.class))).thenAnswer(i -> {
            Reservation r = i.getArgument(0);
            if (r.getId() == null) r.setId("r1");
            return r;
        });
        // Changement de statut atomique : seulement si le statut en base est celui attendu
        when(mongo.findAndModify(any(Query.class), any(Update.class), any(FindAndModifyOptions.class), eq(Reservation.class)))
                .thenAnswer(i -> {
                    Query q = i.getArgument(0);
                    Update u = i.getArgument(1);
                    if (enBase == null || q.getQueryObject().get("statut") != enBase.getStatut()) return null;
                    Document set = (Document) u.getUpdateObject().get("$set");
                    enBase.setStatut((StatutReservation) set.get("statut"));
                    if (set.containsKey("motifRefus")) enBase.setMotifRefus((String) set.get("motifRefus"));
                    return enBase;
                });
    }

    private void enBase(Reservation r) {
        enBase = r;
        when(reservations.findById(r.getId())).thenReturn(Optional.of(r));
    }

    /** La decrementation reussit (stock restant) ou echoue (null) ; le retour du stock reussit toujours. */
    private void stockApresDecrementation(StockPharmacie restant) {
        when(mongo.findAndModify(any(Query.class), any(Update.class), any(FindAndModifyOptions.class), eq(StockPharmacie.class)))
                .thenAnswer(i -> {
                    Update u = i.getArgument(1);
                    int delta = ((Number) ((Document) u.getUpdateObject().get("$inc")).get("quantiteDisponible")).intValue();
                    if (delta < 0) {
                        pendantDecrementation.run();
                        return restant;
                    }
                    return stock(0, false);
                });
    }

    private static UserDto patient(String id) {
        UserDto u = new UserDto();
        u.setId(id);
        u.setRole("PATIENT");
        u.setStatut("ACTIF");
        return u;
    }

    private static StockPharmacie stock(int quantite, boolean suspendu) {
        return StockPharmacie.builder().id("s1").produitId("p1").pharmacyId("PH-1")
                .quantiteDisponible(quantite).suspendu(suspendu).build();
    }

    private static Reservation reservation(int quantite, StatutReservation statut) {
        return Reservation.builder().id("r1").patientId("1").produitId("p1").stockId("s1").pharmacyId("PH-1")
                .quantite(quantite).statut(statut).build();
    }

    private List<Document> incrementsDuStock() {
        ArgumentCaptor<Update> updates = ArgumentCaptor.forClass(Update.class);
        verify(mongo, atLeast(0)).findAndModify(any(Query.class), updates.capture(), any(FindAndModifyOptions.class),
                eq(StockPharmacie.class));
        return updates.getAllValues().stream().map(u -> (Document) u.getUpdateObject().get("$inc")).toList();
    }

    // ---------- demande (patient verifie par User Service) ----------

    @Test
    void patientVerifieCreeUneDemandeEnAttenteEtPublieReservationRequested() {
        when(stockService.verifierPatient("Bearer t")).thenReturn(patient("1"));
        StockPharmacie stock = stock(20, false);
        stock.setPharmacienId("18");
        when(stocks.findById("s1")).thenReturn(Optional.of(stock));

        Reservation r = service.creer(new ReservationRequest("s1", 2), "Bearer t");

        assertEquals(StatutReservation.EN_ATTENTE, r.getStatut());
        assertEquals("1", r.getPatientId());
        assertEquals("PH-1", r.getPharmacyId());
        verify(reservationEvents).demandee(r, "18");
        verifyNoInteractions(mongo);
    }

    @Test
    void unPharmacienNePeutPasReserver() {
        when(stockService.verifierPatient("Bearer t")).thenThrow(new ForbiddenException("Compte patient actif requis"));

        assertThrows(ForbiddenException.class, () -> service.creer(new ReservationRequest("s1", 1), "Bearer t"));
        verify(reservations, never()).save(any());
        verifyNoInteractions(reservationEvents);
    }

    @Test
    void stockSuspenduRefuseImmediatement() {
        when(stockService.verifierPatient(any())).thenReturn(patient("1"));
        when(stocks.findById("s1")).thenReturn(Optional.of(stock(20, true)));

        assertThrows(ConflictException.class, () -> service.creer(new ReservationRequest("s1", 1), "Bearer t"));
        verifyNoInteractions(reservationEvents);
    }

    // ---------- traitement asynchrone ----------

    @Test
    void stockSuffisantConfirmeEtPublieStockUpdatedPuisReservationConfirmed() {
        enBase(reservation(3, StatutReservation.EN_ATTENTE));
        stockApresDecrementation(stock(8, false));
        when(stocks.findById("s1")).thenReturn(Optional.of(stock(8, false)));

        service.traiterDemande("r1");

        assertEquals(StatutReservation.CONFIRMEE, enBase.getStatut());
        verify(stockEvents).publishStockUpdated(any());
        verify(reservationEvents).confirmee(enBase);
    }

    @Test
    void leStockNEstJamaisReecritEnEntierLeStatutEstMisAJourParDesUpdatesCibles() {
        enBase(reservation(3, StatutReservation.EN_ATTENTE));
        stockApresDecrementation(stock(8, false));

        service.traiterDemande("r1");

        // Avant : stocks.save(stock) reecrivait la quantite et pouvait effacer une reservation simultanee
        verify(stocks, never()).save(any());
        ArgumentCaptor<Query> requetes = ArgumentCaptor.forClass(Query.class);
        ArgumentCaptor<Update> updates = ArgumentCaptor.forClass(Update.class);
        verify(mongo, times(3)).updateFirst(requetes.capture(), updates.capture(), eq(StockPharmacie.class));
        assertTrue(requetes.getAllValues().stream().allMatch(q -> q.getQueryObject().containsKey("quantiteDisponible")),
                "chaque statut ne s'applique qu'a une plage de quantite relue en base");
        assertTrue(updates.getAllValues().stream()
                .noneMatch(u -> ((Document) u.getUpdateObject().get("$set")).containsKey("quantiteDisponible")),
                "la quantite n'est jamais reecrite");
        assertEquals(List.of(StatutDisponibilite.RUPTURE, StatutDisponibilite.STOCK_FAIBLE, StatutDisponibilite.DISPONIBLE),
                updates.getAllValues().stream()
                        .map(u -> ((Document) u.getUpdateObject().get("$set")).get("statutDisponibilite")).toList());
    }

    @Test
    void stockInsuffisantRefuseAvecMotif() {
        enBase(reservation(50, StatutReservation.EN_ATTENTE));
        stockApresDecrementation(null);
        when(stocks.findById("s1")).thenReturn(Optional.of(stock(5, false)));

        service.traiterDemande("r1");

        assertEquals(StatutReservation.REFUSEE, enBase.getStatut());
        assertEquals(ReservationService.STOCK_INSUFFISANT, enBase.getMotifRefus());
        verify(reservationEvents).refusee(enBase);
        verifyNoInteractions(stockEvents);
    }

    @Test
    void reservationDejaTraiteeOuAnnuleeEstIgnoree() {
        enBase(reservation(1, StatutReservation.ANNULEE));

        service.traiterDemande("r1");

        verifyNoInteractions(mongo, reservationEvents, stockEvents);
    }

    @Test
    void annuleeAuMomentDuTraitementLeStockEstRendu() {
        enBase(reservation(2, StatutReservation.EN_ATTENTE));
        stockApresDecrementation(stock(8, false));
        // Le patient annule pendant que le consommateur decremente le stock
        pendantDecrementation = () -> enBase.setStatut(StatutReservation.ANNULEE);

        service.traiterDemande("r1");

        assertEquals(StatutReservation.ANNULEE, enBase.getStatut());
        verify(reservationEvents, never()).confirmee(any());
        List<Document> increments = incrementsDuStock();
        assertEquals(-2, ((Number) increments.get(0).get("quantiteDisponible")).intValue());
        assertEquals(2, ((Number) increments.get(1).get("quantiteDisponible")).intValue(), "les 2 unites reviennent au stock");
    }

    // ---------- annulation / retrait ----------

    @Test
    void annulerUneReservationEnAttenteNeTouchePasAuStock() {
        enBase(reservation(2, StatutReservation.EN_ATTENTE));
        when(stockService.verifierPatient(any())).thenReturn(patient("1"));

        assertEquals(StatutReservation.ANNULEE, service.annuler("r1", "Bearer t").getStatut());
        assertTrue(incrementsDuStock().isEmpty());
        verifyNoInteractions(stockEvents);
    }

    @Test
    void annulerUneReservationConfirmeeRendLeStock() {
        enBase(reservation(2, StatutReservation.CONFIRMEE));
        when(stockService.verifierPatient(any())).thenReturn(patient("1"));
        stockApresDecrementation(stock(0, false));
        when(stocks.findById("s1")).thenReturn(Optional.of(stock(12, false)));

        assertEquals(StatutReservation.ANNULEE, service.annuler("r1", "Bearer t").getStatut());
        assertEquals(2, ((Number) incrementsDuStock().get(0).get("quantiteDisponible")).intValue());
        verify(stockEvents).publishStockUpdated(any());
    }

    @Test
    void annulationPendantLaConfirmationRendQuandMemeLeStock() {
        Reservation lue = reservation(2, StatutReservation.EN_ATTENTE);
        when(reservations.findById("r1")).thenReturn(Optional.of(lue));
        enBase = reservation(2, StatutReservation.CONFIRMEE); // confirmee entre la lecture et l'annulation
        when(stockService.verifierPatient(any())).thenReturn(patient("1"));
        stockApresDecrementation(stock(0, false));

        assertEquals(StatutReservation.ANNULEE, service.annuler("r1", "Bearer t").getStatut());
        assertEquals(2, ((Number) incrementsDuStock().get(0).get("quantiteDisponible")).intValue());
    }

    @Test
    void unPatientNAnnulePasLaReservationDUnAutre() {
        when(stockService.verifierPatient(any())).thenReturn(patient("2"));
        enBase(reservation(1, StatutReservation.EN_ATTENTE));

        assertThrows(ForbiddenException.class, () -> service.annuler("r1", "Bearer t"));
    }

    @Test
    void seuleUneReservationConfirmeePeutEtreRetiree() {
        enBase(reservation(1, StatutReservation.EN_ATTENTE));

        assertThrows(ConflictException.class, () -> service.marquerRetiree("r1", "Bearer t"));
        verify(stockService).verifierPharmacien("Bearer t");
    }

    @Test
    void reservationConfirmeeMarqueeRetiree() {
        enBase(reservation(1, StatutReservation.CONFIRMEE));

        assertEquals(StatutReservation.RETIREE, service.marquerRetiree("r1", "Bearer t").getStatut());
    }
}
