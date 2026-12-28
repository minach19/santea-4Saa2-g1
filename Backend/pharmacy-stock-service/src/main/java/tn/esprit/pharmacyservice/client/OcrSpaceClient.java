package tn.esprit.pharmacyservice.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.multipart.MultipartFile;
import tn.esprit.pharmacyservice.dto.OcrSpaceResponse;

@FeignClient(name = "ocrSpaceClient", url = "https://api.ocr.space")
public interface OcrSpaceClient {
    @PostMapping(value = "/parse/image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    OcrSpaceResponse parse(@RequestHeader("apikey") String apiKey,
                           @RequestPart("language") String language,
                           @RequestPart("OCREngine") String moteur,
                           @RequestPart("file") MultipartFile fichier);
}
