package tn.esprit.pharmacyservice.service;

import feign.FeignException;
import lombok.RequiredArgsConstructor;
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

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.*;

@Service
@RequiredArgsConstructor
public class OcrOrdonnanceService {
    private static final String BOUNDARY = "SANTEA_OCR_BOUNDARY_7f31c2";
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
            OcrSpaceResponse result = client.parse(apiKey, "multipart/form-data; boundary=" + BOUNDARY, multipart(file, type));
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
            throw new ServiceUnavailableException("OCR.space est indisponible pour le moment");
        } catch (IOException ex) {
            throw new IllegalArgumentException("Lecture du fichier impossible");
        }
    }

    private byte[] multipart(MultipartFile file, String type) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        part(out, "language", "auto");
        part(out, "OCREngine", "2");
        part(out, "isOverlayRequired", "false");
        String filename = Optional.ofNullable(file.getOriginalFilename()).orElse("ordonnance").replaceAll("[\\r\\n\\\"]", "_");
        out.write(("--" + BOUNDARY + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"" + filename + "\"\r\nContent-Type: " + type + "\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        out.write(file.getBytes()); out.write("\r\n".getBytes(StandardCharsets.UTF_8));
        out.write(("--" + BOUNDARY + "--\r\n").getBytes(StandardCharsets.UTF_8));
        return out.toByteArray();
    }
    private void part(ByteArrayOutputStream out, String name, String value) throws IOException {
        out.write(("--" + BOUNDARY + "\r\nContent-Disposition: form-data; name=\"" + name + "\"\r\n\r\n" + value + "\r\n").getBytes(StandardCharsets.UTF_8));
    }
    private boolean contains(String text, String phrase) { return phrase != null && !phrase.isBlank() && text.contains(normalize(phrase)); }
    private String normalize(String value) { return value == null ? "" : value.toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]+", " ").trim(); }
}
