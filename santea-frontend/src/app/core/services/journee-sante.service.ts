
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { API_URL } from './api-url';
import {
  JourneeSante,
  JourneeSanteRequest
} from '../models/journee-sante';

@Injectable({
  providedIn: 'root'
})
export class JourneeSanteService {

  private http = inject(HttpClient);

  private readonly apiUrl = `${API_URL}/journees-sante`;

  // Afficher les journées d'un patient
  getByUser(userId: number): Observable<JourneeSante[]> {
    return this.http.get<JourneeSante[]>(
      `${this.apiUrl}/utilisateur/${userId}`
    );
  }

  // Rechercher les journées par date
  getByDate(
    userId: number,
    date: string
  ): Observable<JourneeSante[]> {
    return this.http.get<JourneeSante[]>(
      `${this.apiUrl}/utilisateur/${userId}/date/${date}`
    );
  }

  // Rechercher une journée par ID
  getById(id: number): Observable<JourneeSante> {
    return this.http.get<JourneeSante>(
      `${this.apiUrl}/${id}`
    );
  }

  // Ajouter une journée
  create(journee: JourneeSanteRequest): Observable<JourneeSante> {
    return this.http.post<JourneeSante>(
      this.apiUrl,
      journee
    );
  }

  // Modifier une journée
  update(
    id: number,
    journee: JourneeSanteRequest
  ): Observable<JourneeSante> {
    return this.http.put<JourneeSante>(
      `${this.apiUrl}/${id}`,
      journee
    );
  }

  // Calculer l'IMC
  calculerImc(id: number): Observable<JourneeSante> {
    return this.http.put<JourneeSante>(
      `${this.apiUrl}/${id}/calculer-imc`,
      {}
    );
  }

  // Supprimer une journée
  delete(id: number): Observable<void> {
    return this.http.delete<void>(
      `${this.apiUrl}/${id}`
    );
  }
}
