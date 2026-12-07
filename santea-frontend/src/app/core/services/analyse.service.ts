
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { API_URL } from './api-url';

export interface Analyse {
  id: number;
  nom: string;
  description: string;
  unite: string;
}

export interface ResultatAnalyse {
  id: number;
  valeur: number;
  dateResultat: string;
  commentaire?: string;
  userId: number;
  analyse: Analyse;
}

@Injectable({
  providedIn: 'root'
})
export class AnalyseService {

  private http = inject(HttpClient);

  private readonly apiUrl = API_URL;

  // Récupérer le catalogue des analyses médicales
  getAnalyses(): Observable<Analyse[]> {
    return this.http.get<Analyse[]>(`${this.apiUrl}/analyses`);
  }

  // Récupérer les résultats d'un patient
  getResultatsParPatient(userId: string | number): Observable<ResultatAnalyse[]> {
    return this.http.get<ResultatAnalyse[]>(
      `${this.apiUrl}/resultats/user/${userId}`
    );
  }

}
