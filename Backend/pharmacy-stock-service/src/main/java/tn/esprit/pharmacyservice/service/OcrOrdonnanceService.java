package tn.esprit.pharmacyservice.service;

import feign.FeignException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import tn.esprit.pharmacyservice.client.OcrSpaceClient;
import tn.esprit.pharmacyservice.dto.*;
import tn.esprit.pharmacyservice.entity.ProduitPharmaceutique;
import tn.esprit.pharmacyservice.entity.StockPharmacie;
import tn.esprit.pharmacyservice.exception.ServiceUnavailableException;
import tn.esprit.pharmacyservice.repository.ProduitRepository;
import tn.esprit.pharmacyservice.repository.StockRepository;

import java.text.Normalizer;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class OcrOrdonnanceService {
    private static final Set<String> CONTENT_TYPES = Set.of("image/jpeg", "image/png", "application/pdf");
    private final OcrSpaceClient client;
    private final ProduitRepository produitRepository;
    private final StockRepository stockRepository;
    @Value("${ocr.api-key:}") private String apiKey;
    @Value("${ocr.max-file-bytes:1048576}") private long maxFileBytes;

    public ScanOrdonnanceResponse scanner(MultipartFile file) {
        if (file == null || file.isEmpty()) throw new IllegalArgumentException("Le fichier d'ordonnance est obligatoire");
        if (file.getSize() > maxFileBytes) throw new IllegalArgumentException("Le fichier dépasse la limite OCR configurée de " + maxFileBytes + " octets");
        String type = file.getContentType() == null ? "" : file.getContentType().toLowerCase(Locale.ROOT);
        if (!CONTENT_TYPES.contains(type)) throw new IllegalArgumentException("Formats acceptés : JPEG, PNG et PDF");
        if (apiKey == null || apiKey.isBlank()) throw new ServiceUnavailableException("OCR_API_KEY n'est pas configurée");
        try {
            OcrSpaceResponse result = client.parse(apiKey, "auto", "2", file);
            if (result != null && result.isErroredOnProcessing()) log.warn("OCR.space a refuse le fichier : {}", result.getErrorMessage());
            if (result == null || result.isErroredOnProcessing()) throw new ServiceUnavailableException("OCR.space n'a pas pu traiter l'ordonnance");
            String text = result.getParsedResults() == null ? "" : result.getParsedResults().stream()
                    .map(OcrSpaceResponse.ParsedResult::getParsedText).filter(Objects::nonNull).reduce((a,b) -> a + "\n" + b).orElse("");
            String normalized = normalize(text);
            List<ProduitOrdonnanceResponse> matches = produitRepository.findAll().stream()
                    .filter(p -> contains(normalized, p.getNom()) || contains(normalized, p.getDci()))
                    .map(p -> new ProduitOrdonnanceResponse(p, stockRepository.findByProduitId(p.getId()).stream()
                            .filter(s -> !s.isSuspendu() && s.getQuantiteDisponible() > 0).toList()))
                    .toList();
            return new ScanOrdonnanceResponse(text, matches, "Résultat OCR à vérifier et confirmer par le pharmacien; aucun produit ni stock n'a été modifié.");
        } catch (FeignException ex) {
            log.error("Appel a OCR.space impossible ({}) : {}", ex.status(), ex.getClass().getSimpleName(), ex.getCause());
            throw new ServiceUnavailableException("OCR.space est indisponible pour le moment");
        }
    }

    private boolean contains(String text, String phrase) { return phrase != null && !phrase.isBlank() && text.contains(normalize(phrase)); }
    private String normalize(String value) { return value == null ? "" : Normalizer.normalize(value, Normalizer.Form.NFD).replaceAll("\\p{M}+", "").toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]+", " ").trim(); }
}
