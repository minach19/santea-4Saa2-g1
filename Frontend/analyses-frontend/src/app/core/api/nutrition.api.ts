import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export type StatutPlan = 'BROUILLON' | 'ACTIF' | 'TERMINE' | 'ANNULE';
export type TypeRepas = 'PETIT_DEJEUNER' | 'DEJEUNER' | 'DINER' | 'COLLATION';

export interface RepasPlanifie {
  id: number;
  planId: number;
  nomRepas: string;
  typeRepas: TypeRepas;
  description: string | null;
  caloriesEstimees: number | null;
  /** HH:mm:ss */
  heurePrevue: string | null;
}

export type RepasRequest = Omit<RepasPlanifie, 'id' | 'planId'>;

export interface PlanNutritionnelRequest {
  patientId: number;
  nutritionistId: number;
  titre: string;
  description: string;
  /** AAAA-MM-JJ */
  dateDebut: string;
  dateFin: string;
  objectifNutritionnel: string;
  statut: StatutPlan;
}

export interface PlanNutritionnel extends Omit<PlanNutritionnelRequest, 'description'> {
  id: number;
  description: string | null;
  repas: RepasPlanifie[] | null;
}

export interface RecipeNutritionFacts {
  calories: number | null;
  proteinGrams: number | null;
  carbohydratesGrams: number | null;
  fatGrams: number | null;
}

export interface RecipeSearchResult {
  id: number;
  title: string;
  image: string | null;
  readyInMinutes: number | null;
  servings: number | null;
  nutrition: RecipeNutritionFacts;
}

export interface RecipeDetails extends RecipeSearchResult {
  summary: string | null;
  instructions: string | null;
  ingredients: { name: string | null; original: string | null; amount: number | null; unit: string | null }[];
}

/** GET /api/plans/patient/{id}/bilan : calories et poids saisis, comparés au plan actif (pas une prescription). */
export interface BilanNutritionnel {
  statut: 'INSUFFISANT' | 'BONNE_VOIE' | 'A_AJUSTER' | 'ALERTE';
  joursCalories: number;
  joursCaloriesRequis: number;
  pesees: number;
  peseesRequises: number;
  joursEntrePesees: number;
  apportMoyen: number | null;
  planCalories: number | null;
  /** Calories qui garderaient le poids stable, d'après les saisies du patient. */
  besoinEstime: number | null;
  poidsActuel: number | null;
  /** 0 si la variation se confond avec les variations normales. */
  kgParSemaine: number | null;
  poidsPrevu: number | null;
  /** AAAA-MM-JJ */
  datePrevue: string | null;
  planTitre: string | null;
  constats: { code: string; niveau: 'BONNE_VOIE' | 'A_AJUSTER' | 'ALERTE'; titre: string; detail: string }[];
  conseil: string | null;
}

/** nutrition-service (équipe) : plans nutritionnels avec leurs repas, et recherche de recettes (Spoonacular). */
@Injectable({ providedIn: 'root' })
export class NutritionApi {
  private readonly http = inject(HttpClient);
  private readonly plans = '/api/plans';
  private readonly recipes = '/api/recipes';

  allPlans(): Observable<PlanNutritionnel[]> { return this.http.get<PlanNutritionnel[]>(this.plans); }
  plansOfPatient(id: number): Observable<PlanNutritionnel[]> { return this.http.get<PlanNutritionnel[]>(`${this.plans}/patient/${id}`); }
  bilan(patientId: number): Observable<BilanNutritionnel> { return this.http.get<BilanNutritionnel>(`${this.plans}/patient/${patientId}/bilan`); }
  plansOfNutritionist(id: number): Observable<PlanNutritionnel[]> { return this.http.get<PlanNutritionnel[]>(`${this.plans}/nutritionniste/${id}`); }
  create(body: PlanNutritionnelRequest): Observable<PlanNutritionnel> { return this.http.post<PlanNutritionnel>(this.plans, body); }
  update(id: number, body: PlanNutritionnelRequest): Observable<PlanNutritionnel> { return this.http.put<PlanNutritionnel>(`${this.plans}/${id}`, body); }
  delete(id: number): Observable<void> { return this.http.delete<void>(`${this.plans}/${id}`); }

  addMeal(planId: number, body: RepasRequest): Observable<RepasPlanifie> { return this.http.post<RepasPlanifie>(`/api/repas/plan/${planId}`, body); }
  updateMeal(id: number, body: RepasRequest): Observable<RepasPlanifie> { return this.http.put<RepasPlanifie>(`/api/repas/${id}`, body); }
  deleteMeal(id: number): Observable<void> { return this.http.delete<void>(`/api/repas/${id}`); }

  searchRecipes(query: string): Observable<RecipeSearchResult[]> { return this.http.get<RecipeSearchResult[]>(`${this.recipes}/search`, { params: { query } }); }
  recipe(id: number): Observable<RecipeDetails> { return this.http.get<RecipeDetails>(`${this.recipes}/${id}`); }
}
