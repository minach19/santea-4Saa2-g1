package com.santea.servicesantequotidienne.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "symptomes_list")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SymptomeList {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "nom_symptome", nullable = false, unique = true)
    private String nomSymptome;

    @Column(columnDefinition = "TEXT")
    private String description;
}