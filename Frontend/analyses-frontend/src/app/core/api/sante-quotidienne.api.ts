import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  JourneeSante, JourneeSanteRequest, Symptome, SymptomeQuotidien, SymptomeQuotidienRequest, SymptomeRequest, Vigilance,
} from './sante.models';

/** sante-quotidienne-service : journées de santé, catalogue de symptômes, symptômes du jour. Un patient n’accède qu’à ses données ; médecins, nutritionnistes et administration les lisent. */
@Injectable({ providedIn: 'root' })
export class SanteQuotidienneApi {
  private readonly http = inject(HttpClient);
  private readonly journees = '/api/journees';
  private readonly symptomes = '/api/symptomes';
  private readonly quotidiens = '/api/symptomes-quotidiens';

  journeesOf(userId: number): Observable<JourneeSante[]> { return this.http.get<JourneeSante[]>(`${this.journees}/user/${userId}`); }
  vigilanceOf(userId: number): Observable<Vigilance> { return this.http.get<Vigilance>(`${this.journees}/user/${userId}/vigilance`); }
  createJournee(body: JourneeSanteRequest): Observable<JourneeSante> { return this.http.post<JourneeSante>(this.journees, body); }
  updateJournee(id: number, body: JourneeSanteRequest): Observable<JourneeSante> {
    return this.http.put<JourneeSante>(`${this.journees}/${id}`, body);
  }
  deleteJournee(id: number): Observable<void> { return this.http.delete<void>(`${this.journees}/${id}`); }

  symptomeList(): Observable<Symptome[]> { return this.http.get<Symptome[]>(this.symptomes); }
  createSymptome(body: SymptomeRequest): Observable<Symptome> { return this.http.post<Symptome>(this.symptomes, body); }
  updateSymptome(id: number, body: SymptomeRequest): Observable<Symptome> { return this.http.put<Symptome>(`${this.symptomes}/${id}`, body); }
  deleteSymptome(id: number): Observable<void> { return this.http.delete<void>(`${this.symptomes}/${id}`); }

  addSymptomeToJournee(body: SymptomeQuotidienRequest): Observable<SymptomeQuotidien> {
    return this.http.post<SymptomeQuotidien>(this.quotidiens, body);
  }
  updateSymptomeQuotidien(id: number, body: SymptomeQuotidienRequest): Observable<SymptomeQuotidien> {
    return this.http.put<SymptomeQuotidien>(`${this.quotidiens}/${id}`, body);
  }
  deleteSymptomeQuotidien(id: number): Observable<void> { return this.http.delete<void>(`${this.quotidiens}/${id}`); }
}
