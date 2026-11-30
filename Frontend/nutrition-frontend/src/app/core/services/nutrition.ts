
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import {
  PlanNutritionnel,
  RepasPlanifie,
  PlanRequest,
  RepasRequest
} from '../models/nutrition.model';

@Injectable({
  providedIn: 'root'
})
export class Nutrition {

  private http = inject(HttpClient);

  private plansUrl = '/api/plans';
  private repasUrl = '/api/repas';

  // PLANS NUTRITIONNELS

  getPlans(): Observable<PlanNutritionnel[]> {
    return this.http.get<PlanNutritionnel[]>(
      this.plansUrl
    );
  }

  getPlan(id: number): Observable<PlanNutritionnel> {
    return this.http.get<PlanNutritionnel>(
      `${this.plansUrl}/${id}`
    );
  }

  createPlan(data: PlanRequest) {
    return this.http.post<PlanNutritionnel>(
      this.plansUrl, data
    );
  }

  updatePlan(id: number, data: PlanRequest) {
    return this.http.put<PlanNutritionnel>(
      `${this.plansUrl}/${id}`, data
    );
  }

  deletePlan(id: number) {
    return this.http.delete<void>(
      `${this.plansUrl}/${id}`
    );
  }

  getPlansByPatient(id: number) {
    return this.http.get<PlanNutritionnel[]>(
      `${this.plansUrl}/patient/${id}`
    );
  }

  getPlansByNutritionist(id: number) {
    return this.http.get<PlanNutritionnel[]>(
      `${this.plansUrl}/nutritionniste/${id}`
    );
  }

  getPlansByPeriode(debut: string, fin: string) {
    return this.http.get<PlanNutritionnel[]>(
      `${this.plansUrl}/periode`,
      { params: { debut, fin } }
    );
  }

  // REPAS PLANIFIES

  getRepas(): Observable<RepasPlanifie[]> {
    return this.http.get<RepasPlanifie[]>(
      this.repasUrl
    );
  }

  getRepasById(id: number) {
    return this.http.get<RepasPlanifie>(
      `${this.repasUrl}/${id}`
    );
  }

  getRepasByPlan(planId: number) {
    return this.http.get<RepasPlanifie[]>(
      `${this.repasUrl}/plan/${planId}`
    );
  }

  createRepas(planId: number, data: RepasRequest) {
    return this.http.post<RepasPlanifie>(
      `${this.repasUrl}/plan/${planId}`, data
    );
  }

  updateRepas(id: number, data: RepasRequest) {
    return this.http.put<RepasPlanifie>(
      `${this.repasUrl}/${id}`, data
    );
  }

  deleteRepas(id: number) {
    return this.http.delete<void>(
      `${this.repasUrl}/${id}`
    );
  }
}
