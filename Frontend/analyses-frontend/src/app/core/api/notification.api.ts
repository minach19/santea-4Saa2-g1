import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

/** Module qui a déclenché la notification. */
export type ModuleNotification = 'ANALYSES' | 'SANTE' | 'SYMPTOMES' | 'VIGILANCE' | 'RENDEZ_VOUS' | 'RENDEZ_VOUS_NUTRITION' | 'NUTRITION' | 'NUTRITION_BILAN' | 'COACHING' | 'PHARMACIE' | 'PHARMACIE_DEMANDE';

export interface NotificationSante {
  id: number;
  module: ModuleNotification;
  /** Page du site à ouvrir. */
  lien: string;
  resultatId: number | null;
  titre: string;
  message: string;
  lue: boolean;
  /** AAAA-MM-JJTHH:mm:ss */
  dateCreation: string;
}

/** Réglages publics de Firebase ; `actif` est faux tant que analyse-service n'a pas ses clés. */
export interface PushConfig {
  actif: boolean;
  apiKey?: string;
  projectId?: string;
  messagingSenderId?: string;
  appId?: string;
  vapidKey?: string;
}

/** Notifications de l'utilisateur connecté (analyse-service, qui le reconnaît à son jeton). */
@Injectable({ providedIn: 'root' })
export class NotificationApi {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/notifications';

  list(): Observable<NotificationSante[]> { return this.http.get<NotificationSante[]>(this.base); }
  markRead(id: number): Observable<void> { return this.http.put<void>(`${this.base}/${id}/lue`, null); }
  markAllRead(): Observable<void> { return this.http.put<void>(`${this.base}/lues`, null); }
  pushConfig(): Observable<PushConfig> { return this.http.get<PushConfig>(`${this.base}/push`); }
  subscribePush(jeton: string): Observable<void> { return this.http.post<void>(`${this.base}/push/abonnement`, { jeton }); }
  unsubscribePush(jeton: string): Observable<void> { return this.http.post<void>(`${this.base}/push/desabonnement`, { jeton }); }
}
