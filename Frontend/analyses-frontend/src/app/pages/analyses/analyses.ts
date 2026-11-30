import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AnalyseApi } from '../../core/api/analyse.api';
import { Analyse, ResultatAnalyse } from '../../core/api/models';
import { ResultatApi } from '../../core/api/resultat.api';
import { ApiError, isApiError } from '../../core/http/api-error';
import { ConfirmService } from '../../core/ui/confirm.service';
import { ToastService } from '../../core/ui/toast.service';
import { createTableState } from '../../core/util/table-state';
import { DialogComponent } from '../../shared/ui/dialog';
import { EmptyStateComponent } from '../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../shared/ui/error-state';
import { IconComponent } from '../../shared/ui/icon';
import { PaginationComponent } from '../../shared/ui/pagination';
import { AnalyseFormComponent } from './analyse-form';

const fr = new Intl.Collator('fr', { sensitivity: 'base' });

@Component({
  selector: 'app-analyses',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink, IconComponent, PaginationComponent, EmptyStateComponent, ErrorStateComponent, DialogComponent,
    AnalyseFormComponent,
  ],
  templateUrl: './analyses.html',
})
export class AnalysesPage {
  private readonly analyseApi = inject(AnalyseApi);
  private readonly resultatApi = inject(ResultatApi);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly error = signal<ApiError | null>(null);
  protected readonly analyses = signal<Analyse[]>([]);
  private readonly resultats = signal<ResultatAnalyse[]>([]);

  protected readonly counts = computed(() => {
    const m = new Map<number, number>();
    for (const r of this.resultats()) m.set(r.analyse.id, (m.get(r.analyse.id) ?? 0) + 1);
    return m;
  });

  protected readonly table = createTableState<Analyse>(this.analyses, {
    defaultSort: 'nom',
    pageSize: 8,
    search: (a, q) => `${a.nom} ${a.unite} ${a.description ?? ''}`.toLowerCase().includes(q),
    sorters: {
      nom: (a, b) => fr.compare(a.nom, b.nom),
      unite: (a, b) => fr.compare(a.unite, b.unite),
      count: (a, b) => (this.counts().get(a.id) ?? 0) - (this.counts().get(b.id) ?? 0),
    },
  });

  protected readonly formOpen = signal(false);
  protected readonly editing = signal<Analyse | null>(null);
  protected readonly conflict = signal<Analyse | null>(null);

  constructor() { this.load(); }

  protected load(): void {
    this.state.set('loading');
    forkJoin({ a: this.analyseApi.list(), r: this.resultatApi.list() })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ a, r }) => { this.analyses.set(a); this.resultats.set(r); this.state.set('ready'); },
        error: (e: ApiError) => { this.error.set(e); this.state.set('error'); },
      });
  }

  protected openCreate(): void { this.editing.set(null); this.formOpen.set(true); }
  protected openEdit(a: Analyse): void { this.editing.set(a); this.formOpen.set(true); }

  protected onSaved(a: Analyse): void {
    const wasEdit = this.editing() !== null;
    this.formOpen.set(false);
    this.toast.success(wasEdit ? `Analyse « ${a.nom} » modifiée.` : `Analyse « ${a.nom} » créée.`);
    this.load();
  }

  protected async remove(a: Analyse): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Supprimer cette analyse ?',
      message: `« ${a.nom} » sera définitivement supprimée. Cette action est irréversible.`,
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (!ok) return;
    this.analyseApi.delete(a.id).subscribe({
      next: () => { this.toast.success(`Analyse « ${a.nom} » supprimée.`); this.load(); },
      error: (e: unknown) => {
        if (isApiError(e) && e.status === 409) this.conflict.set(a);
        else this.toast.error(isApiError(e) ? e.detail : 'Suppression impossible.');
      },
    });
  }

  protected sortIcon(key: string): string {
    return this.table.sortKey() === key && this.table.sortDir() === 'desc' ? 'arrow-down' : 'arrow-up';
  }
}
