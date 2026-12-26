package tn.esprit.sante.analyse;

import org.junit.jupiter.api.Test;
import org.springframework.amqp.AmqpConnectException;
import tn.esprit.sante.analyse.entities.Analyse;
import tn.esprit.sante.analyse.entities.Bilan;
import tn.esprit.sante.analyse.entities.LigneBilan;
import tn.esprit.sante.analyse.entities.ResultatAnalyse;
import tn.esprit.sante.analyse.exceptions.ServiceIndisponibleException;
import tn.esprit.sante.analyse.messaging.BilanProducer;
import tn.esprit.sante.analyse.repositories.BilanRepository;
import tn.esprit.sante.analyse.repositories.ResultatAnalyseRepository;
import tn.esprit.sante.analyse.services.BilanService;

import java.net.ConnectException;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Bilan asynchrone : ni broker, ni base. */
class BilanServiceTest {

    private final BilanRepository bilans = mock(BilanRepository.class);
    private final ResultatAnalyseRepository resultats = mock(ResultatAnalyseRepository.class);
    private final BilanProducer producer = mock(BilanProducer.class);
    private final BilanService service = new BilanService(bilans, resultats, producer);

    @Test
    void laDemandeRendLaMainSansCalculer() {
        when(bilans.save(any())).thenAnswer(i -> i.getArgument(0));
        assertEquals(Bilan.Statut.EN_ATTENTE, service.demander(11L).getStatut());
        verify(producer).demander(any());
        verifyNoInteractions(resultats);
    }

    @Test
    void rabbitArreteDonneUneErreurClaire() {
        when(bilans.save(any())).thenAnswer(i -> i.getArgument(0));
        doThrow(new AmqpConnectException(new ConnectException("refuse"))).when(producer).demander(any());
        assertThrows(ServiceIndisponibleException.class, () -> service.demander(11L));
        verify(bilans, org.mockito.Mockito.times(2)).save(argThat((Bilan b) -> b.getUserId() == 11L));
    }

    @Test
    void calculeLesStatistiquesParAnalyse() {
        Bilan bilan = new Bilan(11L);
        when(bilans.findById(1L)).thenReturn(Optional.of(bilan));
        when(resultats.rechercher(11L, null)).thenReturn(List.of(
                resultat(2, 1, "Glycemie", 1.2, "2026-12-10"),
                resultat(1, 1, "Glycemie", 0.9, "2026-11-10"),
                resultat(3, 2, "Cholesterol", 1.8, "2026-12-01")));
        service.calculer(1L);

        assertEquals(Bilan.Statut.TERMINE, bilan.getStatut());
        assertEquals(List.of("Cholesterol", "Glycemie"), bilan.getLignes().stream().map(LigneBilan::getAnalyse).toList());
        assertNull(bilan.getLignes().get(0).getVariation());
        LigneBilan g = bilan.getLignes().get(1);
        assertEquals(2, g.getNombre());
        assertEquals(0.9, g.getMinimum());
        assertEquals(1.2, g.getMaximum());
        assertEquals(1.05, g.getMoyenne());
        assertEquals(1.2, g.getDerniereValeur());
        assertEquals(0.3, g.getVariation());
    }

    @Test
    void unMessageRecuDeuxFoisNeRecalculeRien() {
        Bilan bilan = new Bilan(11L);
        bilan.terminer(List.of());
        when(bilans.findById(1L)).thenReturn(Optional.of(bilan));
        service.calculer(1L);
        verify(bilans, never()).save(any());
    }

    @Test
    void uneErreurMarqueLeBilanEtRelanceLeMessage() {
        Bilan bilan = new Bilan(11L);
        when(bilans.findById(1L)).thenReturn(Optional.of(bilan));
        when(resultats.rechercher(11L, null)).thenThrow(new IllegalStateException("base"));
        assertThrows(IllegalStateException.class, () -> service.calculer(1L));
        assertEquals(Bilan.Statut.ECHEC, bilan.getStatut());
    }

    private static ResultatAnalyse resultat(long id, long analyseId, String nom, double valeur, String date) {
        Analyse a = new Analyse();
        a.setId(analyseId);
        a.setNom(nom);
        a.setUnite("g/L");
        ResultatAnalyse r = new ResultatAnalyse();
        r.setId(id);
        r.setAnalyse(a);
        r.setValeur(valeur);
        r.setDateResultat(LocalDate.parse(date));
        return r;
    }
}
