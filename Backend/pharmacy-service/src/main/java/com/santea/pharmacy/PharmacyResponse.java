package com.santea.pharmacy;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

public record PharmacyResponse(
        Long id,
        Long pharmacienId,
        UserSummary pharmacien,
        String nom,
        String adresse,
        String telephone,
        String email,
        String horaires,
        BigDecimal latitude,
        BigDecimal longitude,
        @JsonProperty("isActive") boolean isActive,
        String imageName,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt,
        List<Long> stocks) {

    static PharmacyResponse of(Pharmacy pharmacy, UserSummary pharmacien) {
        return new PharmacyResponse(
                pharmacy.getId(),
                pharmacy.getPharmacienId(),
                pharmacien,
                pharmacy.getNom(),
                pharmacy.getAdresse(),
                pharmacy.getTelephone(),
                pharmacy.getEmail(),
                pharmacy.getHoraires(),
                pharmacy.getLatitude(),
                pharmacy.getLongitude(),
                pharmacy.isActive(),
                pharmacy.getImageName(),
                pharmacy.getCreatedAt(),
                pharmacy.getUpdatedAt(),
                pharmacy.getStocks());
    }
}
