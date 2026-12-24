import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface HealixPrediction {
  id: number;
  symptoms: string[];
  result: {
    prediction?: { disease?: string; probability?: number | null; risk_level?: string; confidence?: number | null } | null;
    explanations?: string[];
  };
  createdAt: string;
}

/** Healix (service de l'équipe) : maladie probable d'après des symptômes, et historique du patient connecté. */
@Injectable({ providedIn: 'root' })
export class HealixApi {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/healix';

  symptoms(): Observable<{ count: number; symptoms: string[] }> { return this.http.get<{ count: number; symptoms: string[] }>(`${this.base}/symptoms`); }
  predict(symptoms: string[]): Observable<HealixPrediction> { return this.http.post<HealixPrediction>(`${this.base}/predictions`, { symptoms }); }
  history(): Observable<HealixPrediction[]> { return this.http.get<HealixPrediction[]>(`${this.base}/predictions/history`); }
}
