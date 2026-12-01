
package com.santea.nutrition.dto;

public record UserVerification(
        Long id,
        boolean existe,
        boolean actif,
        String role,
        boolean roleValide
) {}
