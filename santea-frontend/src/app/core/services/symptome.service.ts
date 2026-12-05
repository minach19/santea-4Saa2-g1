
import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { API_URL } from './api-url';
import { Symptome } from '../models/symptome';
import { SymptomeRequest } from '../models/symptome-request';

@Injectable({
  providedIn: 'root'
})
export class SymptomeService {

  private readonly apiUrl = `${API_URL}/symptomes`;

  constructor(private http: HttpClient) {}

  getAll(): Observable<Symptome[]> {
    return this.http.get<Symptome[]>(this.apiUrl);
  }

  rechercher(nom: string): Observable<Symptome[]> {
    const params = new HttpParams().set('nom', nom);

    return this.http.get<Symptome[]>(
      `${this.apiUrl}/recherche`,
      { params }
    );
  }

  ajouter(request: SymptomeRequest): Observable<Symptome> {
    return this.http.post<Symptome>(
      this.apiUrl,
      request
    );
  }

  modifier(
    id: number,
    request: SymptomeRequest
  ): Observable<Symptome> {
    return this.http.put<Symptome>(
      `${this.apiUrl}/${id}`,
      request
    );
  }

  supprimer(id: number): Observable<void> {
    return this.http.delete<void>(
      `${this.apiUrl}/${id}`
    );
  }
}
