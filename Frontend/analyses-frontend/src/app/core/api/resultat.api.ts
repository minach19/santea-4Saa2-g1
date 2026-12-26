import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ResultatAnalyse, ResultatAnalyseDetail, ResultatCreate, ResultatFilters, ResultatUpdate } from './models';

@Injectable({ providedIn: 'root' })
export class ResultatApi {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/resultats-analyses';

  list(filters: ResultatFilters = {}): Observable<ResultatAnalyse[]> {
    let params = new HttpParams();
    if (filters.userId != null) params = params.set('userId', filters.userId);
    if (filters.analyseId != null) params = params.set('analyseId', filters.analyseId);
    return this.http.get<ResultatAnalyse[]>(this.base, { params });
  }
  get(id: number): Observable<ResultatAnalyseDetail> { return this.http.get<ResultatAnalyseDetail>(`${this.base}/${id}`); }
  create(body: ResultatCreate): Observable<ResultatAnalyse> { return this.http.post<ResultatAnalyse>(this.base, body); }
  update(id: number, body: ResultatUpdate): Observable<ResultatAnalyse> { return this.http.put<ResultatAnalyse>(`${this.base}/${id}`, body); }
  delete(id: number): Observable<void> { return this.http.delete<void>(`${this.base}/${id}`); }
}
