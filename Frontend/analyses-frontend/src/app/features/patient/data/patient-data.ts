import { Injectable, computed, inject, signal } from '@angular/core';
import { ResultatAnalyse } from '../../../core/api/models';
import { ResultatApi } from '../../../core/api/resultat.api';
import { ApiError, isApiError } from '../../../core/http/api-error';
import { PushService } from '../../../core/push/push.service';
import { AuthSession } from '../../../core/session/auth-session';
import { buildSeries, byDateAsc } from './series';

type Status = 'loading' | 'ready' | 'error';

/** Résultats du patient connecté, chargés une seule fois (toujours avec ?userId=<patientId>). */
@Injectable({ providedIn: 'root' })
export class PatientData {
  private readonly api = inject(ResultatApi);
  private readonly session = inject(AuthSession);
  private readonly push = inject(PushService);

  readonly status = signal<Status>('loading');
  readonly error = signal<ApiError | null>(null);
  /** Du plus récent au plus ancien. */
  readonly results = signal<ResultatAnalyse[]>([]);
  readonly series = computed(() => buildSeries(this.results()));

  private loadedFor: number | null = null;
  private requestId = 0;

  ensureLoaded(): void {
    const patient = this.session.user();
    if (!patient) return;
    if (this.loadedFor === patient.id && this.status() !== 'error') return;
    this.load(patient.id);
  }

  reload(): void {
    const patient = this.session.user();
    if (patient) this.load(patient.id);
  }

  /** Déconnexion : efface les résultats en mémoire puis la session démo. */
  async endSession(): Promise<void> {
    this.reset();
    await this.push.forget();
    await this.session.logout();
  }

  private reset(): void {
    this.requestId++;
    this.loadedFor = null;
    this.results.set([]);
    this.error.set(null);
    this.status.set('loading');
  }

  private load(patientId: number): void {
    const request = ++this.requestId;
    this.loadedFor = patientId;
    this.status.set('loading');
    this.error.set(null);
    this.api.list({ userId: patientId }).subscribe({
      next: (rows) => {
        if (request !== this.requestId) return;
        this.results.set(rows.filter((r) => r.userId === patientId).sort((a, b) => byDateAsc(b, a)));
        this.status.set('ready');
      },
      error: (e: unknown) => {
        if (request !== this.requestId) return;
        this.error.set(isApiError(e) ? e : { status: -1, title: 'Erreur', detail: 'Une erreur inattendue est survenue.' });
        this.status.set('error');
      },
    });
  }
}
