
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { switchMap } from 'rxjs/operators';

interface Nutritionist {
  id: number;
  nom: string;
  prenom: string;
  role: string;
}

interface PlanNutritionnel {
  id: number;
  patientId: number;
  nutritionistId: number;
  titre: string;
  description: string;
  dateDebut: string;
  dateFin: string;
  objectifNutritionnel: string;
  statut: 'BROUILLON' | 'ACTIF' | 'TERMINE' | 'ANNULE';
  repas: any[];
}

interface PlanNutritionnelRequest {
  patientId: number;
  nutritionistId: number;
  titre: string;
  description: string;
  dateDebut: string;
  dateFin: string;
  objectifNutritionnel: string;
  statut: 'BROUILLON' | 'ACTIF' | 'TERMINE' | 'ANNULE';
}

@Component({
  selector: 'app-plans-nutritionnels',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule
  ],
  templateUrl: './plans-nutritionnels.html',
  styleUrl: './plans-nutritionnels.scss'
})
export class PlansNutritionnels implements OnInit {

  plans: PlanNutritionnel[] = [];

  loading = true;
  error = '';

  nutritionistId: number | null = null;

  formulaireVisible = false;
  modeModification = false;
  enregistrement = false;

  planEnEditionId: number | null = null;

  messageSucces = '';
  erreurFormulaire = '';

  formulaire: PlanNutritionnelRequest = this.nouveauFormulaire();

  private apiUrl = 'http://localhost:8089/api';

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.chargerPlans();
  }

  nouveauFormulaire(): PlanNutritionnelRequest {
    return {
      patientId: 0,
      nutritionistId: 0,
      titre: '',
      description: '',
      dateDebut: '',
      dateFin: '',
      objectifNutritionnel: '',
      statut: 'BROUILLON'
    };
  }

  // Charger les plans du nutritionniste connecté
  chargerPlans(): void {
    this.loading = true;
    this.error = '';

    this.http.get<Nutritionist>(`${this.apiUrl}/users/me`)
      .pipe(
        switchMap(nutritionniste => {

          if (nutritionniste.role !== 'NUTRITIONNISTE') {
            throw new Error('Le compte connecté n’est pas un nutritionniste.');
          }

          this.nutritionistId = nutritionniste.id;

          return this.http.get<PlanNutritionnel[]>(
            `${this.apiUrl}/plans/nutritionniste/${nutritionniste.id}`
          );
        })
      )
      .subscribe({
        next: data => {
          this.plans = data ?? [];
          this.loading = false;
        },
        error: err => {
          console.error('Erreur chargement des plans :', err);
          this.error = 'Impossible de charger les plans nutritionnels.';
          this.loading = false;
        }
      });
  }

  // Ouvrir le formulaire d'ajout
  ouvrirAjout(): void {
    this.modeModification = false;
    this.planEnEditionId = null;
    this.formulaire = this.nouveauFormulaire();

    this.formulaire.nutritionistId = this.nutritionistId ?? 0;

    this.erreurFormulaire = '';
    this.messageSucces = '';
    this.formulaireVisible = true;
  }

  // Ouvrir le formulaire de modification
  modifierPlan(plan: PlanNutritionnel): void {
    this.modeModification = true;
    this.planEnEditionId = plan.id;

    this.formulaire = {
      patientId: plan.patientId,
      nutritionistId: this.nutritionistId ?? plan.nutritionistId,
      titre: plan.titre,
      description: plan.description || '',
      dateDebut: plan.dateDebut,
      dateFin: plan.dateFin,
      objectifNutritionnel: plan.objectifNutritionnel,
      statut: plan.statut
    };

    this.erreurFormulaire = '';
    this.messageSucces = '';
    this.formulaireVisible = true;
  }

  // Fermer le formulaire
  fermerFormulaire(): void {
    this.formulaireVisible = false;
    this.erreurFormulaire = '';
    this.planEnEditionId = null;
  }

  // Ajouter ou modifier un plan
  enregistrerPlan(): void {

    this.erreurFormulaire = '';
    this.messageSucces = '';

    if (!this.nutritionistId) {
      this.erreurFormulaire = 'Impossible de récupérer le nutritionniste connecté.';
      return;
    }

    if (this.formulaire.patientId <= 0) {
      this.erreurFormulaire = 'Veuillez saisir un identifiant patient valide.';
      return;
    }

    if (!this.formulaire.titre.trim()) {
      this.erreurFormulaire = 'Le titre est obligatoire.';
      return;
    }

    if (!this.formulaire.objectifNutritionnel.trim()) {
      this.erreurFormulaire = 'L’objectif nutritionnel est obligatoire.';
      return;
    }

    if (!this.formulaire.dateDebut || !this.formulaire.dateFin) {
      this.erreurFormulaire = 'Veuillez renseigner les deux dates.';
      return;
    }

    if (this.formulaire.dateFin < this.formulaire.dateDebut) {
      this.erreurFormulaire = 'La date de fin doit être après la date de début.';
      return;
    }

    const request: PlanNutritionnelRequest = {
      ...this.formulaire,
      nutritionistId: this.nutritionistId,
      titre: this.formulaire.titre.trim(),
      description: this.formulaire.description.trim(),
      objectifNutritionnel: this.formulaire.objectifNutritionnel.trim()
    };

    this.enregistrement = true;

    if (this.modeModification && this.planEnEditionId !== null) {

      this.http.put<PlanNutritionnel>(
        `${this.apiUrl}/plans/${this.planEnEditionId}`,
        request
      ).subscribe({
        next: () => {
          this.enregistrement = false;
          this.formulaireVisible = false;
          this.messageSucces = 'Plan nutritionnel modifié avec succès !';
          this.chargerPlans();
        },
        error: err => {
          console.error('Erreur modification :', err);
          this.erreurFormulaire = 'Impossible de modifier le plan nutritionnel.';
          this.enregistrement = false;
        }
      });

    } else {

      this.http.post<PlanNutritionnel>(
        `${this.apiUrl}/plans`,
        request
      ).subscribe({
        next: () => {
          this.enregistrement = false;
          this.formulaireVisible = false;
          this.messageSucces = 'Plan nutritionnel ajouté avec succès !';
          this.chargerPlans();
        },
        error: err => {
          console.error('Erreur ajout :', err);
          this.erreurFormulaire = 'Impossible d’ajouter le plan nutritionnel.';
          this.enregistrement = false;
        }
      });
    }
  }

  // Supprimer un plan
  supprimerPlan(plan: PlanNutritionnel): void {

    const confirmation = confirm(
      `Voulez-vous vraiment supprimer le plan "${plan.titre}" ?`
    );

    if (!confirmation) {
      return;
    }

    this.http.delete(`${this.apiUrl}/plans/${plan.id}`)
      .subscribe({
        next: () => {
          this.messageSucces = 'Plan nutritionnel supprimé avec succès !';
          this.plans = this.plans.filter(p => p.id !== plan.id);
        },
        error: err => {
          console.error('Erreur suppression :', err);
          this.error = 'Impossible de supprimer ce plan nutritionnel.';
        }
      });
  }
}
