import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AnalyseApi } from '../../../core/api/analyse.api';
import { Analyse } from '../../../core/api/models';
import { ApiError, isApiError } from '../../../core/http/api-error';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';

const collator = new Intl.Collator('fr', { sensitivity: 'base' });

/** Catalogue en lecture seule des analyses disponibles. */
@Component({
  selector: 'app-patient-analyses',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EmptyStateComponent, ErrorStateComponent, IconComponent],
  templateUrl: './analyses.html',
})
export class AnalysesPage {
  private readonly api = inject(AnalyseApi);

  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly error = signal<ApiError | null>(null);
  protected readonly analyses = signal<Analyse[]>([]);
  protected readonly query = signal('');
  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.analyses().filter((a) => !q || `${a.nom} ${a.description ?? ''} ${a.unite}`.toLowerCase().includes(q));
  });

  constructor() { this.load(); }

  protected load(): void {
    this.status.set('loading');
    this.api.list().subscribe({
      next: (list) => {
        this.analyses.set([...list].sort((a, b) => collator.compare(a.nom, b.nom)));
        this.status.set('ready');
      },
      error: (e: unknown) => {
        this.error.set(isApiError(e) ? e : { status: -1, title: 'Erreur', detail: 'Une erreur inattendue est survenue.' });
        this.status.set('error');
      },
    });
  }
}
