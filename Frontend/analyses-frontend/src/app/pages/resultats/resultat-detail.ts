import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { EMPTY, catchError, combineLatest, map, of, switchMap, tap } from 'rxjs';
import { Analyse, ResultatAnalyse, ResultatAnalyseDetail } from '../../core/api/models';
import { ResultatApi } from '../../core/api/resultat.api';
import { ApiError, isApiError } from '../../core/http/api-error';
import { ConfirmService } from '../../core/ui/confirm.service';
import { ToastService } from '../../core/ui/toast.service';
import { initials, parseIsoDate } from '../../core/util/dates';
import { roleLabel, statutClass, statutLabel } from '../../core/util/labels';
import { ChartPoint } from '../../shared/charts/chart-utils';
import { LineChartComponent } from '../../shared/charts/line-chart';
import { ErrorStateComponent } from '../../shared/ui/error-state';
import { IconComponent } from '../../shared/ui/icon';
import { ResultatFormComponent } from './resultat-form';

@Component({
  selector: 'app-resultat-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DatePipe, DecimalPipe, IconComponent, LineChartComponent, ErrorStateComponent, ResultatFormComponent],
  templateUrl: './resultat-detail.html',
  styleUrl: './resultat-detail.css',
})
export class ResultatDetailPage {
  /** Paramètre de route :id (withComponentInputBinding). */
  readonly id = input.required<string>();

  private readonly api = inject(ResultatApi);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly error = signal<ApiError | null>(null);
  protected readonly detail = signal<ResultatAnalyseDetail | null>(null);
  protected readonly series = signal<ResultatAnalyse[]>([]);
  protected readonly editOpen = signal(false);
  private readonly reload = signal(0);

  protected readonly points = computed<ChartPoint[]>(() =>
    [...this.series()]
      .map((r) => ({ x: parseIsoDate(r.dateResultat), y: r.valeur }))
      .sort((a, b) => a.x - b.x),
  );
  protected readonly highlightX = computed(() => {
    const d = this.detail();
    return d ? parseIsoDate(d.dateResultat) : null;
  });
  protected readonly analyseList = computed<Analyse[]>(() => {
    const d = this.detail();
    return d ? [d.analyse] : [];
  });

  protected readonly ini = computed(() => initials(this.detail()?.user?.nom, this.detail()?.user?.prenom));
  protected readonly roleLabel = roleLabel;
  protected readonly statutLabel = statutLabel;
  protected readonly statutClass = statutClass;

  constructor() {
    combineLatest([toObservable(this.id), toObservable(this.reload)])
      .pipe(
        tap(() => this.state.set('loading')),
        switchMap(([id]) =>
          this.api.get(Number(id)).pipe(
            switchMap((d) =>
              this.api.list({ userId: d.userId, analyseId: d.analyse.id }).pipe(
                // l'historique est un bonus : sans lui on affiche quand même le résultat
                catchError(() => of<ResultatAnalyse[]>([d])),
                map((series) => ({ d, series })),
              ),
            ),
            catchError((e: ApiError) => { this.error.set(e); this.state.set('error'); return EMPTY; }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ d, series }) => { this.detail.set(d); this.series.set(series); this.state.set('ready'); });
  }

  protected retry(): void { this.reload.update((n) => n + 1); }

  protected onSaved(): void {
    this.editOpen.set(false);
    this.toast.success('Résultat modifié.');
    this.retry();
  }

  protected async remove(): Promise<void> {
    const d = this.detail();
    if (!d) return;
    const ok = await this.confirm.ask({
      title: 'Supprimer ce résultat ?',
      message: `Le résultat « ${d.analyse.nom} » du patient n°${d.userId} sera définitivement supprimé.`,
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (!ok) return;
    this.api.delete(d.id).subscribe({
      next: () => { this.toast.success('Résultat supprimé.'); this.router.navigate(['/medecin/resultats']); },
      error: (e: unknown) => this.toast.error(isApiError(e) ? e.detail : 'Suppression impossible.'),
    });
  }
}
