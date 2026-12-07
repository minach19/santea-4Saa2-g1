
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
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
}
