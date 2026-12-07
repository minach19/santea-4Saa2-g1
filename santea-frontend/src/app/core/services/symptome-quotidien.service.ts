
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { API_URL } from './api-url';
import { SymptomeQuotidien } from '../models/symptome-quotidien';
import { SymptomeQuotidienRequest } from '../models/symptome-quotidien-request';

@Injectable({
  providedIn: 'root'
})
export class SymptomeQuotidienService {

  private readonly apiUrl = `${API_URL}/symptomes-quotidiens`;

  constructor(private http: HttpClient) {}

  ajouterSymptome(
    request: SymptomeQuotidienRequest
  ): Observable<SymptomeQuotidien> {
    return this.http.post<SymptomeQuotidien>(
      this.apiUrl,
      request
    );
  }

  getByUser(userId: number): Observable<SymptomeQuotidien[]> {
    return this.http.get<SymptomeQuotidien[]>(
      `${this.apiUrl}/utilisateur/${userId}`
    );
  }

  getByJournee(journeeSanteId: number): Observable<SymptomeQuotidien[]> {
    return this.http.get<SymptomeQuotidien[]>(
      `${this.apiUrl}/journee/${journeeSanteId}`
    );
  }

  getByUserAndDate(
    userId: number,
    date: string
  ): Observable<SymptomeQuotidien[]> {
    return this.http.get<SymptomeQuotidien[]>(
      `${this.apiUrl}/utilisateur/${userId}/date/${date}`
    );
  }

  modifierSymptome(
    id: number,
    request: SymptomeQuotidienRequest
  ): Observable<SymptomeQuotidien> {
    return this.http.put<SymptomeQuotidien>(
      `${this.apiUrl}/${id}`,
      request
    );
  }

  supprimerSymptome(id: number): Observable<void> {
    return this.http.delete<void>(
      `${this.apiUrl}/${id}`
    );
  }
}
