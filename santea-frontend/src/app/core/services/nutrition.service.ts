
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { API_URL } from './api-url';
import { PlanNutritionnel } from '../models/plan-nutritionnel';

export interface PlanNutritionnelRequest {
  patientId: number;
  nutritionistId: number;
  titre: string;
  description: string;
  dateDebut: string;
  dateFin: string;
  objectifNutritionnel: string;
  statut: string;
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

export interface RecipeIngredient {
  name: string | null;
  original: string | null;
  amount: number | null;
  unit: string | null;
}

export interface RecipeDetails extends RecipeSearchResult {
  summary: string | null;
  instructions: string | null;
  ingredients: RecipeIngredient[];
}

@Injectable({
  providedIn: 'root'
})
export class NutritionService {

  private http = inject(HttpClient);
  private readonly apiUrl = `${API_URL}/plans`;

  // Récupérer les plans d'un patient
  getByPatient(patientId: number): Observable<PlanNutritionnel[]> {
    return this.http.get<PlanNutritionnel[]>(
      `${this.apiUrl}/patient/${patientId}`
    );
  }

  // Récupérer un plan par son identifiant
  getById(id: number): Observable<PlanNutritionnel> {
    return this.http.get<PlanNutritionnel>(
      `${this.apiUrl}/${id}`
    );
  }

  // Ajouter un plan
  create(plan: PlanNutritionnelRequest): Observable<PlanNutritionnel> {
    return this.http.post<PlanNutritionnel>(
      this.apiUrl,
      plan
    );
  }

  // Modifier un plan
  update(
    id: number,
    plan: PlanNutritionnelRequest
  ): Observable<PlanNutritionnel> {
    return this.http.put<PlanNutritionnel>(
      `${this.apiUrl}/${id}`,
      plan
    );
  }

  // Supprimer un plan
  delete(id: number): Observable<void> {
    return this.http.delete<void>(
      `${this.apiUrl}/${id}`
    );
  }

  searchRecipes(query: string): Observable<RecipeSearchResult[]> {
    const params = new HttpParams().set('query', query);
    return this.http.get<RecipeSearchResult[]>(
      `${API_URL}/recipes/search`,
      { params }
    );
  }

  getRecipeDetails(id: number): Observable<RecipeDetails> {
    return this.http.get<RecipeDetails>(`${API_URL}/recipes/${id}`);
  }
}
