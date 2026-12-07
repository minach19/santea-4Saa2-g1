
import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  ChangeDetectorRef
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  Subject,
  Subscription,
  catchError,
  distinctUntilChanged,
  of,
  switchMap,
  takeUntil,
  tap,
  timer
} from 'rxjs';

import {
  NutritionService,
  PlanNutritionnelRequest,
  RecipeDetails,
  RecipeNutritionFacts,
  RecipeSearchResult
} from '../../../core/services/nutrition.service';

import { UserService } from '../../../core/services/user.service';
import { NutritionnisteOption } from '../../../core/models/user';
import { PlanNutritionnel } from '../../../core/models/plan-nutritionnel';

@Component({
  selector: 'app-nutrition',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './nutrition.html',
  styleUrl: './nutrition.scss'
})
export class Nutrition implements OnInit, OnDestroy {

  private nutritionService = inject(NutritionService);
  private userService = inject(UserService);
  private cdr = inject(ChangeDetectorRef);

  plans: PlanNutritionnel[] = [];

  chargement = true;
  erreur = '';
  message = '';

  patientId: number | null = null;
  nutritionnistes: NutritionnisteOption[] = [];
  chargementNutritionnistes = false;
  erreurNutritionnistes = '';

  formulaireVisible = false;
  modeModification = false;
  planIdModifie: number | null = null;
  enregistrement = false;
  planEnSuppression: PlanNutritionnel | null = null;
  suppressionEnCours = false;
  erreurSuppression = '';

  formulaire: PlanNutritionnelRequest = this.nouveauFormulaire();

  rechercheRecette = '';
  suggestionsRecettes: RecipeSearchResult[] = [];
  recetteSelectionnee: RecipeDetails | null = null;
  chargementRecettes = false;
  chargementDetailsRecette = false;
  erreurRecettes = '';
  erreurDetailsRecette = '';
  suggestionsVisibles = false;

  private readonly recherchesRecettes$ = new Subject<string>();
  private readonly detruire$ = new Subject<void>();
  private detailsRecetteSubscription: Subscription | null = null;

  ngOnInit(): void {
    this.recherchesRecettes$.pipe(
      distinctUntilChanged(),
      switchMap((query) => {
        if (query.length < 2) {
          this.chargementRecettes = false;
          return of([]);
        }

        return timer(350).pipe(
          tap(() => {
            this.chargementRecettes = true;
            this.cdr.markForCheck();
          }),
          switchMap(() => this.nutritionService.searchRecipes(query)),
          catchError((error: unknown) => {
            console.error('Erreur de recherche Spoonacular :', error);
            this.erreurRecettes =
              'La recherche de recettes a échoué. Réessayez dans quelques instants.';
            return of([]);
          })
        );
      }),
      takeUntil(this.detruire$)
    ).subscribe((recipes) => {
      this.suggestionsRecettes = recipes;
      this.chargementRecettes = false;
      this.cdr.markForCheck();
    });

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

  ngOnDestroy(): void {
    this.detruire$.next();
    this.detruire$.complete();
    this.recherchesRecettes$.complete();
    this.detailsRecetteSubscription?.unsubscribe();
  }

  rechercherRecettes(query: string): void {
    const normalizedQuery = query.trim();
    this.suggestionsRecettes = [];
    this.recetteSelectionnee = null;
    this.erreurRecettes = '';
    this.erreurDetailsRecette = '';
    this.chargementDetailsRecette = false;
    this.suggestionsVisibles = normalizedQuery.length >= 2;
    this.chargementRecettes = normalizedQuery.length >= 2;
    this.detailsRecetteSubscription?.unsubscribe();
    this.recherchesRecettes$.next(normalizedQuery);
  }

  consulterRecette(recipe: RecipeSearchResult): void {
    this.suggestionsVisibles = false;
    this.recetteSelectionnee = null;
    this.erreurDetailsRecette = '';
    this.chargementDetailsRecette = true;
    this.detailsRecetteSubscription?.unsubscribe();

    this.detailsRecetteSubscription =
      this.nutritionService.getRecipeDetails(recipe.id).subscribe({
        next: (details) => {
          this.recetteSelectionnee = details;
          this.chargementDetailsRecette = false;
          this.cdr.markForCheck();
        },
        error: (error: unknown) => {
          console.error('Erreur de chargement des détails de recette :', error);
          this.erreurDetailsRecette =
            'Impossible de charger les détails de cette recette.';
          this.chargementDetailsRecette = false;
          this.cdr.markForCheck();
        }
      });
  }

  fermerDetailsRecette(): void {
    this.detailsRecetteSubscription?.unsubscribe();
    this.recetteSelectionnee = null;
    this.chargementDetailsRecette = false;
    this.erreurDetailsRecette = '';
  }

  nutritionDisponible(nutrition: RecipeNutritionFacts): boolean {
    return nutrition.calories !== null ||
      nutrition.proteinGrams !== null ||
      nutrition.carbohydratesGrams !== null ||
      nutrition.fatGrams !== null;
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
    this.chargerNutritionnistes();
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
    this.chargerNutritionnistes();
  }

  private chargerNutritionnistes(): void {
    this.chargementNutritionnistes = true;
    this.erreurNutritionnistes = '';

    this.userService.getNutritionnistes().subscribe({
      next: (nutritionnistes) => {
        this.nutritionnistes = nutritionnistes;
        this.chargementNutritionnistes = false;
        this.cdr.markForCheck();
      },
      error: (error: unknown) => {
        console.error('Erreur de chargement des nutritionnistes :', error);
        this.erreurNutritionnistes =
          'Impossible de charger la liste des nutritionnistes.';
        this.chargementNutritionnistes = false;
        this.cdr.markForCheck();
      }
    });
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
    this.erreur = '';
    this.message = '';
    this.erreurSuppression = '';
    this.planEnSuppression = plan;
  }

  confirmerSuppressionPlan(): void {
    const plan = this.planEnSuppression;
    if (!plan || this.suppressionEnCours) {
      return;
    }

    this.suppressionEnCours = true;
    this.erreurSuppression = '';

    this.nutritionService.delete(plan.id).subscribe({
      next: () => {
        this.message = 'Plan nutritionnel supprimé avec succès.';
        this.plans = this.plans.filter(p => p.id !== plan.id);
        this.planEnSuppression = null;
        this.suppressionEnCours = false;
        this.cdr.markForCheck();
      },
      error: (error) => {
        console.error('Erreur lors de la suppression :', error);
        this.erreurSuppression = error.error?.message ||
          'Impossible de supprimer ce plan nutritionnel.';
        this.suppressionEnCours = false;
        this.cdr.markForCheck();
      }
    });
  }

  annulerSuppressionPlan(): void {
    if (this.suppressionEnCours) {
      return;
    }

    this.planEnSuppression = null;
    this.erreurSuppression = '';
  }
}
