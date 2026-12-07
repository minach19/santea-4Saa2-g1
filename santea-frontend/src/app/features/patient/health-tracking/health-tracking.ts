
import { Component, OnInit, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { JourneeSanteService } from '../../../core/services/journee-sante.service';
import { UserService } from '../../../core/services/user.service';
import { GoogleHealthService } from '../../../core/services/google-health.service';
import { ActivatedRoute } from '@angular/router';
import { GoogleHealthStatus, GoogleHealthSyncResult } from '../../../core/models/google-health';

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
  private googleHealth = inject(GoogleHealthService);
  private route = inject(ActivatedRoute);

  userId!: number;

  journees: JourneeSante[] = [];

  loading = false;
  erreur = '';
  message = '';
  googleStatus: GoogleHealthStatus | null = null;
  googleSync: GoogleHealthSyncResult | null = null;
  googleSyncDate: string | null = null;
  googleBusy = false;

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
    this.route.queryParamMap.subscribe(params => {
      const result = params.get('googleHealth');
      const callbackMessage = params.get('googleHealthMessage');
      if (result === 'connected') this.message = 'Compte Google Health connecté.';
      if (result === 'denied') this.erreur = callbackMessage || 'Autorisation Google Health refusée. Vérifiez que vous avez accepté l’accès demandé dans Google.';
      if (result === 'unlinked') this.erreur = callbackMessage || 'Ce compte Google ne possède pas encore de profil Google Health actif.';
      if (result === 'error') this.erreur = callbackMessage || 'La connexion Google Health a échoué. Vérifiez la configuration OAuth puis réessayez.';
      if (result) history.replaceState({}, '', window.location.pathname);
    });
    this.userService.getMe().subscribe({
      next: (user) => {
        this.userId = user.id;
        this.chargerJournees();
        this.chargerStatutGoogle();
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Erreur récupération utilisateur :', err);
        this.erreur = 'Impossible de récupérer les informations du patient.';
        this.cdr.markForCheck();
      }
    });
  }

  chargerStatutGoogle(): void {
    this.googleHealth.status().subscribe({
      next: status => {
        this.googleStatus = status;
        if (status.connected) this.googleHealth.history(Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris').subscribe({
          next: history => { this.googleSync = history; this.appliquerGoogleAuxJournees(); this.cdr.markForCheck(); },
          error: () => this.cdr.markForCheck()
        });
        this.cdr.markForCheck();
      },
      error: err => { this.googleStatus = null; this.erreur = err.error?.detail || err.error?.message || ''; this.cdr.markForCheck(); }
    });
  }

  connecterGoogle(): void {
    if (this.googleBusy) return;
    this.googleBusy = true;
    this.googleHealth.authorizationUrl().subscribe({
      next: result => window.location.assign(result.authorizationUrl),
      error: err => { this.erreur = err.error?.detail || err.error?.message || 'Impossible de démarrer la connexion Google Health.'; this.googleBusy = false; this.cdr.markForCheck(); }
    });
  }

  synchroniserGoogle(journee?: JourneeSante): void {
    if (this.googleBusy) return;
    this.googleBusy = true;
    this.erreur = '';
    this.googleHealth.synchronize(Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris', journee?.date).subscribe({
      next: result => {
        this.googleSyncDate = journee?.date ?? null;
        if (journee) {
          const history = new Map((this.googleSync?.history ?? []).map(day => [day.date, day]));
          history.delete(journee.date);
          result.history.forEach(day => history.set(day.date, day));
          this.googleSync = { ...result, history: [...history.values()].sort((a, b) => a.date.localeCompare(b.date)), noData: history.size === 0 };
        } else {
          this.googleSync = result;
        }
        this.appliquerGoogleAuxJournees();
        this.message = result.noData
          ? `Aucun pas Google Health renvoyé pour le ${journee?.date ?? 'jour sélectionné'}.`
          : `Pas Google Health synchronisés pour le ${journee?.date ?? 'jour'}.`;
        this.googleBusy = false;
        this.chargerStatutGoogle();
        this.chargerJournees();
        this.cdr.markForCheck();
      },
      error: err => { this.erreur = err.error?.detail || err.error?.message || 'La synchronisation Google Health a échoué.'; this.googleBusy = false; this.cdr.markForCheck(); }
    });
  }

  deconnecterGoogle(): void {
    this.googleHealth.disconnect().subscribe({
      next: () => { this.googleStatus = { connected: false, lastSyncedAt: null, dailyGoalSteps: 10000 }; this.googleSync = null; this.message = 'Compte Google Health déconnecté.'; this.cdr.markForCheck(); },
      error: err => { this.erreur = err.error?.detail || err.error?.message || 'Impossible de déconnecter Google Health.'; this.cdr.markForCheck(); }
    });
  }

  nouveauFormulaire(): JourneeSanteRequest {
    return {
      userId: this.userId ?? 0,
      date: this.dateLocaleAujourdhui(),

      poids: null,
      taille: null,

      tensionSystolique: null,
      tensionDiastolique: null,
      step: null,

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
        this.appliquerGoogleAuxJournees();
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


  private appliquerGoogleAuxJournees(): void {
    const donneesGoogle = this.googleSync?.history ?? [];
    const donneesParDate = new Map(donneesGoogle.map(day => [day.date, day]));
    this.journees = this.journees.map(journee => {
      const google = donneesParDate.get(journee.date);
      return {
        ...journee,
        googleSteps: google?.steps ?? null,
        googleCaloriesBurned: google?.caloriesBurned ?? null,
      };
    });
  }

  private dateLocaleAujourdhui(): string {
    const maintenant = new Date();
    const annee = maintenant.getFullYear();
    const mois = String(maintenant.getMonth() + 1).padStart(2, '0');
    const jour = String(maintenant.getDate()).padStart(2, '0');
    return `${annee}-${mois}-${jour}`;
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
      taille: journee.taille == null ? null : journee.taille * 100,
      tensionSystolique: journee.tensionSystolique ?? null,
      tensionDiastolique: journee.tensionDiastolique ?? null,
      step: journee.step ?? null,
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

    const requete = {
      ...this.formulaire,
      // The backend stores height in metres for BMI calculations; the form is in centimetres.
      taille: this.formulaire.taille == null ? null : this.formulaire.taille / 100
    };

    const operation = this.modeModification && this.journeeSelectionneeId
      ? this.journeeService.update(this.journeeSelectionneeId, requete)
      : this.journeeService.create(requete);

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
