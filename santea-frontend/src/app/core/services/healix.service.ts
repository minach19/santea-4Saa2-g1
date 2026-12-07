import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { API_URL } from './api-url';
import {
  HealixPredictionHistory,
  HealixPredictionResult,
  HealixSymptomsResponse
} from '../models/healix';

@Injectable({ providedIn: 'root' })
export class HealixService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${API_URL}/healix`;

  getSymptoms(): Observable<HealixSymptomsResponse> {
    return this.http.get<HealixSymptomsResponse>(`${this.apiUrl}/symptoms`);
  }

  health(): Observable<{ status?: string; system?: string; timestamp?: string }> {
    return this.http.get<{ status?: string; system?: string; timestamp?: string }>(
      `${this.apiUrl}/health`
    );
  }

  predict(symptoms: string[]): Observable<HealixPredictionHistory> {
    return this.http.post<HealixPredictionHistory>(
      `${this.apiUrl}/predictions`,
      { symptoms }
    );
  }

  getHistory(): Observable<HealixPredictionHistory[]> {
    return this.http.get<HealixPredictionHistory[]>(`${this.apiUrl}/predictions/history`);
  }
}
