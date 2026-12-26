import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { isApiError } from '../http/api-error';
import { Observable } from 'rxjs';

export interface GoogleHealthStatus {
  connected: boolean;
  lastSyncedAt: string | null;
  dailyGoalSteps: number;
}

export interface GoogleHealthDay {
  date: string;
  steps: number | null;
  caloriesBurned: number | null;
}

export interface GoogleHealthResult {
  history: GoogleHealthDay[];
  totalStepsToday: number | null;
  dailyGoalSteps: number;
  progressPercent: number | null;
  lastSyncedAt: string | null;
  noData: boolean;
}

/** Google Agenda et Google Health (services de l'équipe), réservés au patient connecté. */
@Injectable({ providedIn: 'root' })
export class GoogleApi {
  private readonly http = inject(HttpClient);
  private readonly calendar = '/api/rendezvous/google-calendar';
  private readonly health = '/api/google-health';
  private readonly timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  calendarStatus(): Observable<{ connected: boolean }> { return this.http.get<{ connected: boolean }>(`${this.calendar}/status`); }
  calendarUrl(): Observable<{ authorizationUrl: string }> { return this.http.get<{ authorizationUrl: string }>(`${this.calendar}/connect`); }
  calendarSync(): Observable<{ synchronizedCount: number }> { return this.http.post<{ synchronizedCount: number }>(`${this.calendar}/synchronize`, {}); }
  calendarDisconnect(): Observable<unknown> { return this.http.post(`${this.calendar}/disconnect`, {}); }

  healthStatus(): Observable<GoogleHealthStatus> { return this.http.get<GoogleHealthStatus>(`${this.health}/status`); }
  healthUrl(): Observable<{ authorizationUrl: string }> { return this.http.get<{ authorizationUrl: string }>(`${this.health}/connect`); }
  healthSync(): Observable<GoogleHealthResult> { return this.http.post<GoogleHealthResult>(`${this.health}/sync`, null, { params: { timeZone: this.timeZone } }); }
  healthHistory(): Observable<GoogleHealthResult> { return this.http.get<GoogleHealthResult>(`${this.health}/history`, { params: { timeZone: this.timeZone } }); }
  healthDisconnect(): Observable<void> { return this.http.delete<void>(`${this.health}/disconnect`); }
}

/** Ouvre la page d'autorisation, seulement si elle est bien chez Google. */
/** Le service répond 503 tant que l'équipe n'a pas renseigné ses clés Google. */
export function googleConnectError(e: unknown): string {
  if (!isApiError(e)) return 'Opération impossible.';
  return e.status === 503 ? 'La connexion à Google n’est pas encore activée sur la plateforme.' : e.detail;
}

export function openGoogle(url: string): boolean {
  if (!url.startsWith('https://accounts.google.com/')) return false;
  window.location.assign(url);
  return true;
}
