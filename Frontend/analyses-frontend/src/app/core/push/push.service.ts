import { Injectable, inject, signal } from '@angular/core';
import type { Messaging } from 'firebase/messaging';
import { Observable, Subject, firstValueFrom, timeout } from 'rxjs';
import { NotificationApi, PushConfig } from '../api/notification.api';

/** off : Firebase non configuré ou navigateur non compatible ; ask : à activer par l'utilisateur ; on : abonné ; denied : refusé dans le navigateur ; brave : service push désactivé dans les réglages de Brave. */
export type PushState = 'off' | 'ask' | 'on' | 'denied' | 'brave';

const WORKER = '/firebase-messaging-sw.js';

/** Abonnement de ce navigateur aux notifications Firebase. Le SDK n'est téléchargé que si Firebase est configuré. */
@Injectable({ providedIn: 'root' })
export class PushService {
  private readonly api = inject(NotificationApi);
  private readonly _state = signal<PushState>('off');
  private readonly received$ = new Subject<void>();
  private config: PushConfig | null = null;
  private messaging: Messaging | null = null;
  private token: string | null = null;
  readonly state = this._state.asReadonly();
  /** Émet quand le service worker reçoit un push pendant que le site est ouvert. */
  readonly received: Observable<void> = this.received$.asObservable();

  constructor() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', (e: MessageEvent) => {
        if (e.data?.type === 'santea-push') this.received$.next();
      });
    }
  }

  /** À l'ouverture de l'espace patient : se réabonne sans rien demander si l'autorisation existe déjà. */
  async init(): Promise<void> {
    if (!('serviceWorker' in navigator) || !('Notification' in window) || !('PushManager' in window)) return;
    try {
      this.config = await firstValueFrom(this.api.pushConfig());
      if (!this.config.actif) return;
      if (Notification.permission === 'denied') this._state.set('denied');
      else if (Notification.permission === 'granted') await this.subscribe();
      else this._state.set('ask');
    } catch (e) {
      this._state.set(this.config?.actif ? this.failure(e) : 'off');
    }
  }

  /** Doit partir d'un clic : le navigateur demande l'autorisation. Renvoie false si l'abonnement échoue. */
  async enable(): Promise<boolean> {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      this._state.set(permission === 'denied' ? 'denied' : 'ask');
      return false;
    }
    try {
      await this.subscribe();
      return true;
    } catch (e) {
      this._state.set(this.failure(e));
      return false;
    }
  }

  /** Avant la déconnexion : ce navigateur ne doit plus recevoir les notifications du compte qui part. */
  async forget(): Promise<void> {
    const token = this.token;
    this.token = null;
    this._state.set('off');
    if (!token) return;
    try {
      await firstValueFrom(this.api.unsubscribePush(token).pipe(timeout(3000)));
    } catch { /* la déconnexion continue ; le jeton Firebase est supprimé juste après */ }
    try {
      const { deleteToken } = await import('firebase/messaging');
      if (this.messaging) await Promise.race([deleteToken(this.messaging), new Promise((r) => setTimeout(r, 3000))]);
    } catch { /* idem */ }
  }

  /** Brave coupe par défaut le service push de Google : l'abonnement y échoue avec AbortError, même si l'utilisateur a autorisé le site. */
  private failure(e: unknown): PushState {
    return 'brave' in navigator && (e as Error | null)?.name === 'AbortError' ? 'brave' : 'ask';
  }

  private async subscribe(): Promise<void> {
    const c = this.config;
    if (!c?.actif) return;
    const [{ getApps, initializeApp }, { getMessaging, getToken }] = await Promise.all([import('firebase/app'), import('firebase/messaging')]);
    const app = getApps()[0] ?? initializeApp({ apiKey: c.apiKey, projectId: c.projectId, messagingSenderId: c.messagingSenderId, appId: c.appId });
    this.messaging = getMessaging(app);
    await navigator.serviceWorker.register(WORKER);
    const registration = await navigator.serviceWorker.ready;
    this.token = await getToken(this.messaging, { vapidKey: c.vapidKey, serviceWorkerRegistration: registration });
    await firstValueFrom(this.api.subscribePush(this.token));
    this._state.set('on');
  }
}
