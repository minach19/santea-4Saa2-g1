package com.santea.pharmacy;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@JsonIgnoreProperties(ignoreUnknown = true)
public record UserVerification(Long id, boolean existe, boolean actif, String role, boolean roleValide) {}
