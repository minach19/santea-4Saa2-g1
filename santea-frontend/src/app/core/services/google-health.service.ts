import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from './api-url';
import { GoogleHealthStatus, GoogleHealthSyncResult } from '../models/google-health';

@Injectable({ providedIn: 'root' })
export class GoogleHealthService {
  private http = inject(HttpClient);
  private readonly url = `${API_URL}/google-health`;

  status(): Observable<GoogleHealthStatus> {
    return this.http.get<GoogleHealthStatus>(`${this.url}/status`);
  }

  authorizationUrl(): Observable<{ authorizationUrl: string }> {
    return this.http.get<{ authorizationUrl: string }>(`${this.url}/connect`);
  }

  synchronize(timeZone: string, date?: string): Observable<GoogleHealthSyncResult> {
    let params = new HttpParams().set('timeZone', timeZone);
    if (date) params = params.set('startDate', date).set('endDate', date);
    return this.http.post<GoogleHealthSyncResult>(`${this.url}/sync`, null, {
      params
    });
  }

  history(timeZone: string): Observable<GoogleHealthSyncResult> {
    return this.http.get<GoogleHealthSyncResult>(`${this.url}/history`, {
      params: new HttpParams().set('timeZone', timeZone)
    });
  }

  disconnect(): Observable<void> {
    return this.http.delete<void>(`${this.url}/disconnect`);
  }
}
