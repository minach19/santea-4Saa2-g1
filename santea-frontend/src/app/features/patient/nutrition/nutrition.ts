
import {
  Component,
  OnInit,
  inject,
  ChangeDetectorRef
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import {
  NutritionService,
  PlanNutritionnelRequest
} from '../../../core/services/nutrition.service';

import { UserService } from '../../../core/services/user.service';
import { PlanNutritionnel } from '../../../core/models/plan-nutritionnel';

@Component({
  selector: 'app-nutrition',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './nutrition.html',
  styleUrl: './nutrition.scss'
})
export class Nutrition implements OnInit {

  private nutritionService = inject(NutritionService);
  private userService = inject(UserService);
  private cdr = inject(ChangeDetectorRef);

  plans: PlanNutritionnel[] = [];

  chargement = true;
  erreur = '';
  message = '';

  patientId: number | null = null;

  formulaireVisible = false;
  modeModification = false;
  planIdModifie: number | null = null;
  enregistrement = false;

  formulaire: PlanNutritionnelRequest = this.nouveauFormulaire();

  ngOnInit(): void {
    this.userService.getMe().subscribe({
      next: (user) => {
        this.patientId = user.id;
        console.log('Patient connecté :', user);
        this.chargerPlans(user.id);
      },
      error: (error) => {
        console.error('Erreur de récupération du patient :', error);
        this.erreur = 'Impossible de récupérer votre profil.';
        this.chargement = false;
        this.cdr.markForCheck();
      }
    });
  }

  nouveauFormulaire(): PlanNutritionnelRequest {
    return {
      patientId: this.patientId ?? 0,
      nutritionistId: 0,
      titre: '',
      description: '',
      dateDebut: '',
      dateFin: '',
      objectifNutritionnel: '',
      statut: 'BROUILLON'
    };
  }

  chargerPlans(patientId: number): void {
    this.chargement = true;
    this.erreur = '';

    this.nutritionService.getByPatient(patientId).subscribe({
      next: (data) => {
        this.plans = data;
        console.log('Plans nutritionnels :', data);
        this.chargement = false;
        this.cdr.markForCheck();
      },
      error: (error) => {
        console.error('Erreur de récupération des plans :', error);
        this.erreur = 'Impossible de charger vos programmes nutritionnels.';
        this.chargement = false;
        this.cdr.markForCheck();
      }
    });
  }

  ouvrirAjout(): void {
    this.modeModification = false;
    this.planIdModifie = null;
    this.formulaire = this.nouveauFormulaire();
    this.formulaireVisible = true;
    this.message = '';
    this.erreur = '';
  }

  ouvrirModification(plan: PlanNutritionnel): void {
    this.modeModification = true;
    this.planIdModifie = plan.id;

    this.formulaire = {
      patientId: plan.patientId,
      nutritionistId: plan.nutritionistId,
      titre: plan.titre,
      description: plan.description,
      dateDebut: plan.dateDebut,
      dateFin: plan.dateFin,
      objectifNutritionnel: plan.objectifNutritionnel,
      statut: plan.statut
    };

    this.formulaireVisible = true;
    this.message = '';
    this.erreur = '';
  }

  fermerFormulaire(): void {
    this.formulaireVisible = false;
    this.planIdModifie = null;
    this.modeModification = false;
    this.formulaire = this.nouveauFormulaire();
  }

  enregistrerPlan(): void {
    if (this.patientId === null) {
      this.erreur = 'Impossible de récupérer le patient connecté.';
      return;
    }

    if (
      !this.formulaire.titre.trim() ||
      !this.formulaire.description.trim() ||
      !this.formulaire.objectifNutritionnel.trim() ||
      !this.formulaire.dateDebut ||
      !this.formulaire.dateFin ||
      !this.formulaire.nutritionistId
    ) {
      this.erreur = 'Veuillez remplir tous les champs obligatoires.';
      return;
    }

    if (this.formulaire.dateFin < this.formulaire.dateDebut) {
      this.erreur = 'La date de fin doit être après la date de début.';
      return;
    }

    const demande: PlanNutritionnelRequest = {
      ...this.formulaire,
      patientId: this.patientId
    };

    this.enregistrement = true;
    this.erreur = '';
    this.message = '';

    const operation = this.modeModification && this.planIdModifie !== null
      ? this.nutritionService.update(this.planIdModifie, demande)
      : this.nutritionService.create(demande);

    operation.subscribe({
      next: () => {
        this.message = this.modeModification
          ? 'Plan nutritionnel modifié avec succès.'
          : 'Plan nutritionnel ajouté avec succès.';

        this.enregistrement = false;
        this.formulaireVisible = false;
        this.chargerPlans(this.patientId!);
        this.cdr.markForCheck();
      },
      error: (error) => {
        console.error('Erreur lors de l’enregistrement :', error);
        this.erreur = error.error?.message ||
          'Une erreur est survenue lors de l’enregistrement du plan.';
        this.enregistrement = false;
        this.cdr.markForCheck();
      }
    });
  }

  supprimerPlan(plan: PlanNutritionnel): void {
    const confirmation = confirm(
      `Voulez-vous vraiment supprimer le plan "${plan.titre}" ?`
    );

    if (!confirmation) {
      return;
    }

    this.erreur = '';
    this.message = '';

    this.nutritionService.delete(plan.id).subscribe({
      next: () => {
        this.message = 'Plan nutritionnel supprimé avec succès.';
        this.plans = this.plans.filter(p => p.id !== plan.id);
        this.cdr.markForCheck();
      },
      error: (error) => {
        console.error('Erreur lors de la suppression :', error);
        this.erreur = error.error?.message ||
          'Impossible de supprimer ce plan nutritionnel.';
        this.cdr.markForCheck();
      }
    });
  }
}
