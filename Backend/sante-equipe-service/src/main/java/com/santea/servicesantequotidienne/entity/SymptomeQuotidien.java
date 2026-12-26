package com.santea.servicesantequotidienne.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "symptomes_quotidiens")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SymptomeQuotidien {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "journee_sante_id", nullable = false)
    @JsonIgnore
    private JourneeSante journeeSante;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "symptome_id", nullable = false)
    private SymptomeList symptome;

    private String intensite;

    @Column(nullable = false)
    private LocalDate date;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
    }
}