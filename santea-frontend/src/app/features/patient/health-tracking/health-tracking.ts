
import { Component, OnInit, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { JourneeSanteService } from '../../../core/services/journee-sante.service';
import { UserService } from '../../../core/services/user.service';

import {
  JourneeSante,
  JourneeSanteRequest
} from '../../../core/models/journee-sante';

@Component({
  selector: 'app-health-tracking',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './health-tracking.html',
  styleUrl: './health-tracking.scss'
})
export class HealthTracking implements OnInit {

  private journeeService = inject(JourneeSanteService);
  private userService = inject(UserService);
  private cdr = inject(ChangeDetectorRef);

  userId!: number;

  journees: JourneeSante[] = [];

  loading = false;
  erreur = '';
  message = '';

  afficherFormulaire = false;
  modeModification = false;
  journeeSelectionneeId: number | null = null;

  readonly activitesPhysiques = [
    'Aucune activité',
    'Marche',
    'Course à pied',
    'Vélo',
    'Natation',
    'Renforcement musculaire',
    'Yoga / étirements',
    'Autre'
  ];

  readonly niveauxStress = ['Faible', 'Modéré', 'Élevé', 'Très élevé'];
  readonly humeurs = ['Très bonne', 'Bonne', 'Neutre', 'Mauvaise', 'Très mauvaise'];
  readonly choixAlimentation = [
    'Équilibrée',
    'Riche en fruits et légumes',
    'Riche en protéines',
    'Riche en féculents',
    'Repas rapide / transformé',
    'Autre'
  ];

  formulaire: JourneeSanteRequest = this.nouveauFormulaire();

  ngOnInit(): void {
    this.userService.getMe().subscribe({
      next: (user) => {
        this.userId = user.id;
        this.chargerJournees();
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Erreur récupération utilisateur :', err);
        this.erreur = 'Impossible de récupérer les informations du patient.';
        this.cdr.markForCheck();
      }
    });
  }

  nouveauFormulaire(): JourneeSanteRequest {
    return {
      userId: this.userId ?? 0,
      date: new Date().toISOString().split('T')[0],

      poids: null,
      taille: null,

      tensionSystolique: null,
      tensionDiastolique: null,

      sommeil: '',
      activitePhysique: '',

      eauBue: null,
      calories: null,

      stress: '',
      humeur: '',
      alimentation: ''
    };
  }

  chargerJournees(): void {
    this.loading = true;
    this.erreur = '';

    this.journeeService.getByUser(this.userId).subscribe({
      next: (data) => {
        this.journees = data;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Erreur chargement journées :', err);
        this.erreur = 'Impossible de charger le suivi quotidien.';
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }

  ouvrirAjout(): void {
    this.modeModification = false;
    this.journeeSelectionneeId = null;
    this.formulaire = this.nouveauFormulaire();
    this.afficherFormulaire = true;
    this.message = '';
    this.erreur = '';
  }

  ouvrirModification(journee: JourneeSante): void {
    this.modeModification = true;
    this.journeeSelectionneeId = journee.id!;

    this.formulaire = {
      userId: this.userId,
      date: journee.date,
      poids: journee.poids ?? null,
      taille: journee.taille ?? null,
      tensionSystolique: journee.tensionSystolique ?? null,
      tensionDiastolique: journee.tensionDiastolique ?? null,
      sommeil: journee.sommeil ?? '',
      activitePhysique: journee.activitePhysique ?? '',
      eauBue: journee.eauBue ?? null,
      calories: journee.calories ?? null,
      stress: journee.stress ?? '',
      humeur: journee.humeur ?? '',
      alimentation: journee.alimentation ?? ''
    };

    this.afficherFormulaire = true;
    this.message = '';
    this.erreur = '';
  }

  fermerFormulaire(): void {
    this.afficherFormulaire = false;
    this.journeeSelectionneeId = null;
  }

  enregistrerJournee(): void {
    if (!this.formulaire.date) {
      this.erreur = 'Veuillez choisir une date.';
      return;
    }

    this.formulaire.userId = this.userId;

    const operation = this.modeModification && this.journeeSelectionneeId
      ? this.journeeService.update(this.journeeSelectionneeId, this.formulaire)
      : this.journeeService.create(this.formulaire);

    operation.subscribe({
      next: () => {
        this.message = this.modeModification
          ? 'Journée de santé modifiée avec succès.'
          : 'Journée de santé ajoutée avec succès.';

        this.afficherFormulaire = false;
        this.chargerJournees();
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Erreur enregistrement :', err);
        this.erreur = err.error?.message || 'Une erreur est survenue lors de l’enregistrement.';
        this.cdr.markForCheck();
      }
    });
  }

  calculerImc(journee: JourneeSante): void {
    if (!journee.id) return;

    this.journeeService.calculerImc(journee.id).subscribe({
      next: () => {
        this.message = 'IMC calculé avec succès.';
        this.chargerJournees();
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Erreur calcul IMC :', err);
        this.erreur = err.error?.message || 'Impossible de calculer l’IMC. Vérifiez le poids et la taille.';
        this.cdr.markForCheck();
      }
    });
  }

  supprimerJournee(journee: JourneeSante): void {
    if (!journee.id) return;

    const confirmation = confirm(
      'Voulez-vous vraiment supprimer cette journée de santé ?'
    );

    if (!confirmation) return;

    this.journeeService.delete(journee.id).subscribe({
      next: () => {
        this.message = 'Journée de santé supprimée avec succès.';
        this.chargerJournees();
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Erreur suppression :', err);
        this.erreur = 'Impossible de supprimer cette journée.';
        this.cdr.markForCheck();
      }
    });
  }
}
