import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AnalyseApi } from '../../core/api/analyse.api';
import { Analyse, ResultatAnalyse } from '../../core/api/models';
import { ResultatApi } from '../../core/api/resultat.api';
import { ApiError } from '../../core/http/api-error';
import { parseIsoDate } from '../../core/util/dates';
import { DonutChartComponent } from '../../shared/charts/donut-chart';
import { LineChartComponent } from '../../shared/charts/line-chart';
import { ChartPoint } from '../../shared/charts/chart-utils';
import { CountUpComponent } from '../../shared/ui/count-up';
import { EmptyStateComponent } from '../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../shared/ui/error-state';
import { IconComponent } from '../../shared/ui/icon';
import { PulseLineComponent } from '../../shared/ui/pulse-line';

@Component({
  selector: 'app-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink, DatePipe, DecimalPipe, IconComponent, PulseLineComponent, CountUpComponent, LineChartComponent,
    DonutChartComponent, EmptyStateComponent, ErrorStateComponent,
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class DashboardPage {
  private readonly analyseApi = inject(AnalyseApi);
  private readonly resultatApi = inject(ResultatApi);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly error = signal<ApiError | null>(null);
  protected readonly analyses = signal<Analyse[]>([]);
  protected readonly resultats = signal<ResultatAnalyse[]>([]);
  protected readonly today = new Date();

  protected readonly kpis = computed(() => {
    const now = new Date();
    const rs = this.resultats();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime();
    return [
      { label: 'Analyses', icon: 'flask', value: this.analyses().length, link: '/admin/analyses' },
      { label: 'Résultats', icon: 'clipboard', value: rs.length, link: '/admin/resultats' },
      {
        label: 'Résultats du mois', icon: 'calendar',
        value: rs.filter((r) => { const t = parseIsoDate(r.dateResultat); return t >= monthStart && t < nextMonth; }).length,
        link: '/admin/resultats',
      },
      { label: 'Patients distincts', icon: 'users', value: new Set(rs.map((r) => r.userId)).size, link: '/admin/resultats' },
    ];
  });

  /** Nombre de résultats par mois (12 derniers mois au plus). */
  protected readonly monthly = computed<ChartPoint[]>(() => {
    const rs = this.resultats();
    if (!rs.length) return [];
    const stamps = rs.map((r) => parseIsoDate(r.dateResultat));
    const now = new Date();
    const first = (t: number) => { const d = new Date(t); return d.getFullYear() * 12 + d.getMonth(); };
    const endIdx = Math.max(first(now.getTime()), first(Math.max(...stamps)));
    const startIdx = Math.max(first(Math.min(...stamps)), endIdx - 11);
    const counts = new Map<number, number>();
    for (const t of stamps) { const k = first(t); if (k >= startIdx && k <= endIdx) counts.set(k, (counts.get(k) ?? 0) + 1); }
    const out: ChartPoint[] = [];
    for (let k = startIdx; k <= endIdx; k++) out.push({ x: new Date(Math.floor(k / 12), k % 12, 1).getTime(), y: counts.get(k) ?? 0 });
    return out;
  });

  protected readonly perAnalyse = computed(() => {
    const m = new Map<string, number>();
    for (const r of this.resultats()) m.set(r.analyse.nom, (m.get(r.analyse.nom) ?? 0) + 1);
    return [...m].map(([label, value]) => ({ label, value }));
  });

  protected readonly latest = computed(() =>
    [...this.resultats()]
      .sort((a, b) => b.dateResultat.localeCompare(a.dateResultat) || b.id - a.id)
      .slice(0, 6),
  );

  protected readonly monthLabel = (n: number): string =>
    new Date(n).toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' });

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
}
