package com.santea.nutrition.bilan;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;

/** Dernier statut calcule et derniere notification envoyee : evite de prevenir deux fois pour la meme chose. */
@Entity
@Table(name = "suivi_bilan")
@Getter
@Setter
@NoArgsConstructor
public class SuiviBilan {

    @Id
    @Column(name = "patient_id")
    private Long patientId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Bilan.Statut statut = Bilan.Statut.INSUFFISANT;

    @Enumerated(EnumType.STRING)
    private Bilan.Statut statutNotifie;

    private LocalDate dateNotification;

    public SuiviBilan(Long patientId) { this.patientId = patientId; }
}
