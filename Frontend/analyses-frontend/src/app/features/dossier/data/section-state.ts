import { Observable } from 'rxjs';
import { signal } from '@angular/core';
import { ApiError, isApiError } from '../../../core/http/api-error';

/** État de chargement d'une section de page (données, erreur, statut) : une section en échec n'empêche pas les autres. */
export class SectionState<T> {
  readonly status = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly error = signal<ApiError | null>(null);
  readonly data = signal<T | null>(null);
  private token = 0;

  load(source: Observable<T>): void {
    const mine = ++this.token;
    this.status.set('loading');
    this.error.set(null);
    source.subscribe({
      next: (value) => {
        if (mine !== this.token) return;
        this.data.set(value);
        this.status.set('ready');
      },
      error: (e: unknown) => {
        if (mine !== this.token) return;
        this.error.set(isApiError(e) ? e : { status: -1, title: 'Erreur', detail: 'Une erreur inattendue est survenue.' });
        this.status.set('error');
      },
    });
  }

  reset(): void {
    this.token++;
    this.status.set('idle');
    this.error.set(null);
    this.data.set(null);
  }
}
