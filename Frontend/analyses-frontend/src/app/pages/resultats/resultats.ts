import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EMPTY, catchError, debounceTime, switchMap, tap } from 'rxjs';
import { AnalyseApi } from '../../core/api/analyse.api';
import { Analyse, ResultatAnalyse } from '../../core/api/models';
import { ResultatApi } from '../../core/api/resultat.api';
import { ApiError, isApiError } from '../../core/http/api-error';
import { ConfirmService } from '../../core/ui/confirm.service';
import { ToastService } from '../../core/ui/toast.service';
import { createTableState } from '../../core/util/table-state';
import { EmptyStateComponent } from '../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../shared/ui/error-state';
import { IconComponent } from '../../shared/ui/icon';
import { PaginationComponent } from '../../shared/ui/pagination';
import { ResultatFormComponent } from './resultat-form';

const fr = new Intl.Collator('fr', { sensitivity: 'base' });

function toId(v: string | null): number | null {
  const n = v == null || v.trim() === '' ? NaN : Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
}

@Component({
  selector: 'app-resultats',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink, DatePipe, DecimalPipe, IconComponent, PaginationComponent, EmptyStateComponent, ErrorStateComponent,
    ResultatFormComponent,
  ],
  templateUrl: './resultats.html',
})
export class ResultatsPage {
  private readonly api = inject(ResultatApi);
  private readonly analyseApi = inject(AnalyseApi);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly error = signal<ApiError | null>(null);
  protected readonly analyses = signal<Analyse[]>([]);
  protected readonly rows = signal<ResultatAnalyse[]>([]);

  // Filtres : patient et analyse sont envoyés à l'API (?userId=&analyseId=), les dates sont filtrées côté client
  protected readonly userFilter = signal<number | null>(null);
  protected readonly analyseFilter = signal<number | null>(null);
  protected readonly dateFrom = signal('');
  protected readonly dateTo = signal('');
  private readonly reload = signal(0);

  protected readonly inRange = computed(() => {
    const from = this.dateFrom();
    const to = this.dateTo();
    return this.rows().filter((r) => (!from || r.dateResultat >= from) && (!to || r.dateResultat <= to));
  });

  protected readonly table = createTableState<ResultatAnalyse>(this.inRange, {
    defaultSort: 'date',
    defaultDir: 'desc',
    pageSize: 8,
    search: (r, q) =>
      `${r.analyse.nom} ${r.commentaire ?? ''} ${r.userId} ${r.valeur}`.toLowerCase().includes(q),
    sorters: {
      user: (a, b) => a.userId - b.userId,
      analyse: (a, b) => fr.compare(a.analyse.nom, b.analyse.nom),
      valeur: (a, b) => a.valeur - b.valeur,
      date: (a, b) => a.dateResultat.localeCompare(b.dateResultat) || a.id - b.id,
    },
  });

  protected readonly hasFilters = computed(
    () => this.userFilter() !== null || this.analyseFilter() !== null || !!this.dateFrom() || !!this.dateTo() || !!this.table.query(),
  );

  protected readonly formOpen = signal(false);
  protected readonly editing = signal<ResultatAnalyse | null>(null);

  constructor() {
    this.analyseApi.list().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: (a) => this.analyses.set(a), error: () => this.analyses.set([]) });

    // Filtres de l'URL (?analyseId=&userId=), p. ex. depuis la page Analyses ou le dialogue 409
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((q) => {
      this.analyseFilter.set(toId(q.get('analyseId')));
      this.userFilter.set(toId(q.get('userId')));
    });

    toObservable(computed(() => ({ u: this.userFilter(), a: this.analyseFilter(), r: this.reload() })))
      .pipe(
        debounceTime(250),
        tap(() => this.state.set('loading')),
        switchMap((q) =>
          this.api.list({ userId: q.u, analyseId: q.a }).pipe(
            catchError((e: ApiError) => { this.error.set(e); this.state.set('error'); return EMPTY; }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((rows) => { this.rows.set(rows); this.state.set('ready'); });
  }

  protected retry(): void { this.reload.update((n) => n + 1); }

  protected setUser(v: string): void { this.userFilter.set(toId(v)); this.table.setPage(1); }
  protected setAnalyse(v: string): void { this.analyseFilter.set(toId(v)); this.table.setPage(1); }
  protected setFrom(v: string): void { this.dateFrom.set(v); this.table.setPage(1); }
  protected setTo(v: string): void { this.dateTo.set(v); this.table.setPage(1); }

  protected clearFilters(): void {
    this.userFilter.set(null); this.analyseFilter.set(null); this.dateFrom.set(''); this.dateTo.set('');
    this.table.setQuery('');
    this.router.navigate([], { queryParams: {}, replaceUrl: true });
  }

  protected openCreate(): void { this.editing.set(null); this.formOpen.set(true); }
  protected openEdit(r: ResultatAnalyse): void { this.editing.set(r); this.formOpen.set(true); }

  protected onSaved(): void {
    const wasEdit = this.editing() !== null;
    this.formOpen.set(false);
    this.toast.success(wasEdit ? 'Résultat modifié.' : 'Résultat enregistré.');
    this.retry();
  }

  protected async remove(r: ResultatAnalyse): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Supprimer ce résultat ?',
      message: `Le résultat « ${r.analyse.nom} » du patient n°${r.userId} sera définitivement supprimé.`,
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (!ok) return;
    this.api.delete(r.id).subscribe({
      next: () => { this.toast.success('Résultat supprimé.'); this.retry(); },
      error: (e: unknown) => this.toast.error(isApiError(e) ? e.detail : 'Suppression impossible.'),
    });
  }

  protected open(r: ResultatAnalyse): void { this.router.navigate(['/medecin/resultats', r.id]); }

  protected sortIcon(key: string): string {
    return this.table.sortKey() === key && this.table.sortDir() === 'desc' ? 'arrow-down' : 'arrow-up';
  }
}
