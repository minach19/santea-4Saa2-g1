import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Analyse, AnalyseRequest, ResultatAnalyse } from './models';

@Injectable({ providedIn: 'root' })
export class AnalyseApi {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/analyses';

  list(): Observable<Analyse[]> { return this.http.get<Analyse[]>(this.base); }
  get(id: number): Observable<Analyse> { return this.http.get<Analyse>(`${this.base}/${id}`); }
  create(body: AnalyseRequest): Observable<Analyse> { return this.http.post<Analyse>(this.base, body); }
  update(id: number, body: AnalyseRequest): Observable<Analyse> { return this.http.put<Analyse>(`${this.base}/${id}`, body); }
  delete(id: number): Observable<void> { return this.http.delete<void>(`${this.base}/${id}`); }
  resultats(id: number): Observable<ResultatAnalyse[]> {
    return this.http.get<ResultatAnalyse[]>(`${this.base}/${id}/resultats-analyses`);
  }
}
