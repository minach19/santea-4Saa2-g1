import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export interface Symptom {
  id: number;
  nomSymptome: string;
  description?: string | null;
}

export interface DailySymptom {
  id: number;
  symptome?: Symptom | null;
  intensite?: string | null;
  date: string;
}

export interface HealthEntry {
  id?: number;
  userId: number;
  date: string;
  symptomesQuotidiens?: DailySymptom[] | null;
  poids?: number | null;
  taille?: number | null;
  imc?: number | null;
  tensionSystolique?: number | null;
  tensionDiastolique?: number | null;
  sommeil?: string | null;
  activitePhysique?: string | null;
  eauBue?: number | null;
  calories?: number | null;
  stress?: string | null;
  humeur?: string | null;
  alimentation?: string | null;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly baseUrl = 'http://localhost:8081/api';

  constructor(private readonly http: HttpClient) {}

  getSymptoms(): Observable<Symptom[]> {
    return this.http.get<Symptom[]>(`${this.baseUrl}/symptomes`);
  }

  getEntries(userId: number): Observable<HealthEntry[]> {
    return this.http.get<HealthEntry[]>(`${this.baseUrl}/journees/user/${userId}`);
  }

  createEntry(entry: HealthEntry): Observable<HealthEntry> {
    return this.http.post<HealthEntry>(`${this.baseUrl}/journees`, entry);
  }

  updateEntry(id: number, entry: HealthEntry): Observable<HealthEntry> {
    return this.http.put<HealthEntry>(`${this.baseUrl}/journees/${id}`, entry);
  }

  deleteEntry(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/journees/${id}`);
  }

  addDailySymptom(request: {
    userId: number;
    journeeSanteId: number;
    symptomeId: number;
    intensite: string;
    date: string;
  }): Observable<DailySymptom> {
    return this.http.post<DailySymptom>(`${this.baseUrl}/symptomes-quotidiens`, request);
  }

  getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (typeof error.error === 'string' && error.error.trim()) return error.error;
      if (typeof error.error?.message === 'string') return error.error.message;
      if (error.status === 0) {
        return 'Impossible de joindre le backend. Vérifiez qu’il fonctionne sur http://localhost:8081.';
      }
      return `Erreur du backend (${error.status}) : ${error.message}`;
    }
    return 'Une erreur inattendue est survenue.';
  }
}
