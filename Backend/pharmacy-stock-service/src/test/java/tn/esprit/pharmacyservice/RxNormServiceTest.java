package tn.esprit.pharmacyservice;

import org.junit.jupiter.api.Test;
import tn.esprit.pharmacyservice.client.RxNormClient;
import tn.esprit.pharmacyservice.dto.RxNormDrugsResponse;
import tn.esprit.pharmacyservice.dto.RxNormIdResponse;
import tn.esprit.pharmacyservice.dto.RxNormRelatedResponse;
import tn.esprit.pharmacyservice.service.RxNormService;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class RxNormServiceTest {
    private final RxNormClient client = mock(RxNormClient.class);
    private final RxNormService service = new RxNormService(client);

    @Test
    void normaliseAliasEtMetEnCacheLeResultat() {
        var drug = new RxNormDrugsResponse();
        var dg = new RxNormDrugsResponse.DrugGroup();
        var cg = new RxNormDrugsResponse.ConceptGroup();
        var concept = new RxNormDrugsResponse.ConceptProperties();
        concept.setRxcui("161"); concept.setName("acetaminophen 500 MG Oral Tablet");
        cg.setConceptProperties(List.of(concept)); dg.setConceptGroup(List.of(cg)); drug.setDrugGroup(dg);
        var related = new RxNormRelatedResponse();
        var rg = new RxNormRelatedResponse.RelatedGroup();
        var ingredientGroup = new RxNormRelatedResponse.ConceptGroup(); ingredientGroup.setTty("IN");
        var ingredient = new RxNormRelatedResponse.ConceptProperties(); ingredient.setName("acetaminophen");
        ingredientGroup.setConceptProperties(List.of(ingredient)); rg.setConceptGroup(List.of(ingredientGroup)); related.setRelatedGroup(rg);
        when(client.searchDrugs("acetaminophen")).thenReturn(drug);
        when(client.relatedIngredients("161", "IN")).thenReturn(related);

        var result = service.normaliser("paracétamol");
        assertTrue(result.trouve());
        assertEquals("161", result.rxcui());
        assertEquals(List.of("acetaminophen"), result.substancesActives());
        assertEquals(result, service.normaliser("paracétamol"));
        verify(client, times(1)).searchDrugs("acetaminophen");
    }

    @Test
    void leNomExactPasseAvantLesAssociations() {
        var related = new RxNormRelatedResponse();
        var rg = new RxNormRelatedResponse.RelatedGroup();
        var ingredients = new RxNormRelatedResponse.ConceptGroup(); ingredients.setTty("IN");
        var ibuprofen = new RxNormRelatedResponse.ConceptProperties(); ibuprofen.setName("ibuprofen");
        ingredients.setConceptProperties(List.of(ibuprofen)); rg.setConceptGroup(List.of(ingredients)); related.setRelatedGroup(rg);
        when(client.findByName("Ibuprofen")).thenReturn(new RxNormIdResponse(new RxNormIdResponse.IdGroup(List.of("5640"))));
        when(client.relatedIngredients("5640", "IN")).thenReturn(related);

        var result = service.normaliser("Ibuprofen");
        assertEquals("5640", result.rxcui());
        assertEquals("ibuprofen", result.dci());
        verify(client, never()).searchDrugs(any());
    }

    @Test
    void produitInconnuSignaleLaSaisieManuelle() {
        var drug = new RxNormDrugsResponse();
        var group = new RxNormDrugsResponse.DrugGroup(); group.setConceptGroup(List.of()); drug.setDrugGroup(group);
        when(client.searchDrugs("Produit local inconnu")).thenReturn(drug);
        var result = service.normaliser("Produit local inconnu");
        assertFalse(result.trouve());
        assertTrue(result.saisieManuelleRequise());
    }
}
