import { Injectable, inject, signal } from '@angular/core';
import { SanteQuotidienneApi } from '../../../core/api/sante-quotidienne.api';
import { JourneeSante, Symptome } from '../../../core/api/sante.models';
import { ApiError, isApiError } from '../../../core/http/api-error';

type Status = 'loading' | 'ready' | 'error';

function toError(e: unknown): ApiError {
  return isApiError(e) ? e : { status: -1, title: 'Erreur', detail: 'Une erreur inattendue est survenue.' };
}

/**
 * Journées de santé d'un utilisateur et catalogue de symptômes, chargés une fois et partagés par les pages.
 * Les journées sont rechargées quand on change d'utilisateur (patient connecté ou patient consulté par le personnel).
 */
@Injectable({ providedIn: 'root' })
export class SanteStore {
  private readonly api = inject(SanteQuotidienneApi);

  readonly status = signal<Status>('loading');
  readonly error = signal<ApiError | null>(null);
  /** Du plus récent au plus ancien. */
  readonly journees = signal<JourneeSante[]>([]);
  readonly catalogue = signal<Symptome[]>([]);
  readonly catalogueError = signal<ApiError | null>(null);

  private userId: number | null = null;
  private request = 0;
  private catalogueLoaded = false;

  ensureLoaded(userId: number): void {
    if (this.userId === userId && this.status() !== 'error') return;
    this.userId = userId;
    this.load();
  }

  reload(): void {
    if (this.userId !== null) this.load();
  }

  loadCatalogue(force = false): void {
    if (this.catalogueLoaded && !force) return;
    this.catalogueLoaded = true;
    this.catalogueError.set(null);
    this.api.symptomeList().subscribe({
      next: (list) => this.catalogue.set([...list].sort((a, b) => a.nomSymptome.localeCompare(b.nomSymptome, 'fr'))),
      error: (e: unknown) => {
        this.catalogueLoaded = false;
        this.catalogueError.set(toError(e));
      },
    });
  }

  private load(): void {
    const request = ++this.request;
    const userId = this.userId;
    if (userId === null) return;
    this.status.set('loading');
    this.error.set(null);
    this.api.journeesOf(userId).subscribe({
      next: (list) => {
        if (request !== this.request) return;
        this.journees.set(list);
        this.status.set('ready');
      },
      error: (e: unknown) => {
        if (request !== this.request) return;
        this.error.set(toError(e));
        this.status.set('error');
      },
    });
  }
}
