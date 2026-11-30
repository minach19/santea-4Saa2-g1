import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { EMPTY, catchError, combineLatest, forkJoin, of, switchMap, tap } from 'rxjs';
import { AnalyseApi } from '../../core/api/analyse.api';
import { Analyse, ResultatAnalyse, UserProfile } from '../../core/api/models';
import { ResultatApi } from '../../core/api/resultat.api';
import { UserApi } from '../../core/api/user.api';
import { ApiError } from '../../core/http/api-error';
import { ToastService } from '../../core/ui/toast.service';
import { initials } from '../../core/util/dates';
import { roleLabel, statutClass, statutLabel } from '../../core/util/labels';
import { SparklineComponent } from '../../shared/charts/sparkline';
import { EmptyStateComponent } from '../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../shared/ui/error-state';
import { IconComponent } from '../../shared/ui/icon';
import { ResultatFormComponent } from '../resultats/resultat-form';

interface Group {
  analyse: Analyse;
  /** triés par date croissante */
  items: ResultatAnalyse[];
  latest: ResultatAnalyse;
  delta: number | null;
}

@Component({
  selector: 'app-patient',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink, DatePipe, DecimalPipe, IconComponent, SparklineComponent, EmptyStateComponent, ErrorStateComponent,
    ResultatFormComponent,
  ],
  templateUrl: './patient.html',
  styleUrl: './patient.css',
})
export class PatientPage {
  /** Paramètre de route :userId. */
  readonly userId = input.required<string>();

  private readonly resultatApi = inject(ResultatApi);
  private readonly analyseApi = inject(AnalyseApi);
  private readonly userApi = inject(UserApi);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly error = signal<ApiError | null>(null);
  protected readonly results = signal<ResultatAnalyse[]>([]);
  protected readonly analyses = signal<Analyse[]>([]);
  protected readonly user = signal<UserProfile | null>(null);
  protected readonly formOpen = signal(false);
  private readonly reload = signal(0);

  protected readonly id = computed(() => {
    const n = Number(this.userId());
    return Number.isInteger(n) && n > 0 ? n : null;
  });

  protected readonly groups = computed<Group[]>(() => {
    const m = new Map<number, ResultatAnalyse[]>();
    for (const r of this.results()) {
      const list = m.get(r.analyse.id) ?? [];
      list.push(r);
      m.set(r.analyse.id, list);
    }
    return [...m.values()]
      .map((list) => {
        const items = [...list].sort((a, b) => a.dateResultat.localeCompare(b.dateResultat) || a.id - b.id);
        const latest = items[items.length - 1];
        const prev = items.length > 1 ? items[items.length - 2] : null;
        return { analyse: latest.analyse, items, latest, delta: prev ? latest.valeur - prev.valeur : null };
      })
      .sort((a, b) => b.latest.dateResultat.localeCompare(a.latest.dateResultat));
  });

  protected readonly lastDate = computed(() => this.groups()[0]?.latest.dateResultat ?? null);
  protected readonly ini = computed(() => initials(this.user()?.nom, this.user()?.prenom));
  protected readonly roleLabel = roleLabel;
  protected readonly statutLabel = statutLabel;
  protected readonly statutClass = statutClass;

  constructor() {
    combineLatest([toObservable(this.id), toObservable(this.reload)])
      .pipe(
        tap(() => this.state.set('loading')),
        switchMap(([id]) => {
          if (id === null) { this.error.set({ status: 400, title: 'Identifiant invalide', detail: 'Le numéro de patient est invalide.' }); this.state.set('error'); return EMPTY; }
          return forkJoin({
            results: this.resultatApi.list({ userId: id }),
            analyses: this.analyseApi.list().pipe(catchError(() => of<Analyse[]>([]))),
            // le profil est facultatif : on dégrade sans bruit s'il est indisponible
            user: this.userApi.get(id).pipe(catchError(() => of<UserProfile | null>(null))),
          }).pipe(catchError((e: ApiError) => { this.error.set(e); this.state.set('error'); return EMPTY; }));
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ results, analyses, user }) => {
        this.results.set(results); this.analyses.set(analyses); this.user.set(user); this.state.set('ready');
      });
  }

  protected retry(): void { this.reload.update((n) => n + 1); }

  protected values(g: Group): number[] { return g.items.map((i) => i.valeur); }

  protected onSaved(): void {
    this.formOpen.set(false);
    this.toast.success('Résultat enregistré.');
    this.retry();
  }
}
