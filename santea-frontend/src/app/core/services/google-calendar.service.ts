import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from './api-url';

export interface GoogleCalendarStatus {
  connected: boolean;
}

export interface GoogleCalendarDisconnectResult {
  connected: boolean;
  googleAccessRevoked: boolean;
}

export interface GoogleCalendarSyncResult {
  synchronizedCount: number;
}

@Injectable({
  providedIn: 'root'
})
export class GoogleCalendarService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${API_URL}/rendezvous/google-calendar`;

  getStatus(): Observable<GoogleCalendarStatus> {
    return this.http.get<GoogleCalendarStatus>(`${this.apiUrl}/status`);
  }

  getAuthorizationUrl(): Observable<{ authorizationUrl: string }> {
    return this.http.get<{ authorizationUrl: string }>(
      `${this.apiUrl}/connect`
    );
  }

  disconnect(): Observable<GoogleCalendarDisconnectResult> {
    return this.http.post<GoogleCalendarDisconnectResult>(
      `${this.apiUrl}/disconnect`,
      {}
    );
  }

  synchronizeAppointments(): Observable<GoogleCalendarSyncResult> {
    return this.http.post<GoogleCalendarSyncResult>(
      `${this.apiUrl}/synchronize`,
      {}
    );
  }
}
