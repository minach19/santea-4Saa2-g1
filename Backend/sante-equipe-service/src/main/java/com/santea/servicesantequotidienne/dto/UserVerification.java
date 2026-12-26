
package com.santea.servicesantequotidienne.dto;

public record UserVerification(
        Long id,
        boolean existe,
        boolean actif,
        String role,
        boolean roleValide
) {
}
