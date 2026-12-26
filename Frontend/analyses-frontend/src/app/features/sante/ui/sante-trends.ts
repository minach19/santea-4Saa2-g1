import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { JourneeSante } from '../../../core/api/sante.models';
import { formatDateFr } from '../../../core/util/dates';
import { LineChartComponent } from '../../../shared/charts/line-chart';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { IconComponent } from '../../../shared/ui/icon';
import { StatCardComponent } from '../../../shared/ui/stat-card';
import { METRICS, Metric, MetricId, PERIODS, PeriodId, describe, periodStart, seriesOf, streaks } from '../data/sante-utils';

/**
 * Courbe d'une grandeur sur une période, statistiques descriptives (minimum, maximum, moyenne, dernière valeur)
 * et séries de jours renseignés. Aucune valeur n'est qualifiée : pas de seuil, pas de couleur de jugement.
 * Grandeur et période sont dans l'URL (?metrique=&periode=).
 */
@Component({
  selector: 'app-sante-trends',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, LineChartComponent, EmptyStateComponent, IconComponent, StatCardComponent],
  templateUrl: './sante-trends.html',
  styles: `
    :host { --acc: var(--mod-sante); display: grid; gap: var(--s3); }
    .controls { display: flex; flex-wrap: wrap; gap: var(--s2); align-items: flex-end; }
    .controls .field { margin: 0; min-width: 220px; }
    .seg { display: inline-flex; flex-wrap: wrap; gap: 6px; padding: 5px; border-radius: 999px; background: var(--surface-2); }
    .seg button { min-height: 40px; padding: 0 16px; border: 0; border-radius: 999px; background: transparent; color: var(--muted); font-weight: 600; }
    .seg button[aria-pressed='true'] { background: var(--surface); color: var(--link); box-shadow: var(--shadow-1); }
    .stats { display: grid; gap: var(--s2); grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); }
    .tablewrap { overflow-x: auto; border: 1px solid var(--border); border-radius: var(--radius-l); background: var(--surface); }
    table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
    caption { text-align: left; padding: var(--s2); font-weight: 650; }
    th, td { text-align: left; padding: 10px var(--s2); border-top: 1px solid var(--border); }
    thead th { background: var(--surface-2); font-size: .85rem; }
    .note { display: flex; gap: 10px; color: var(--muted); font-size: .92rem; }
  `,
})
export class SanteTrendsComponent {
  readonly journees = input.required<JourneeSante[]>();

  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  protected readonly metrics = METRICS;
  protected readonly periods = PERIODS;
  protected readonly fmt = formatDateFr;

  protected readonly metric = computed<Metric>(() => METRICS.find((m) => m.id === this.params().get('metrique')) ?? METRICS[0]);
  protected readonly period = computed<PeriodId>(() => PERIODS.find((p) => p.id === this.params().get('periode'))?.id ?? '90j');
  protected readonly points = computed(() => seriesOf(this.journees(), this.metric(), this.period()));
  protected readonly stats = computed(() => describe(this.points()));
  protected readonly rowsDesc = computed(() => [...this.points()].reverse());
  protected readonly chartPoints = computed(() => this.points().map((p) => ({ x: p.x, y: p.y })));
  protected readonly streak = computed(() => streaks(this.journees()));
  protected readonly filledInPeriod = computed(() => {
    const from = periodStart(this.period());
    return this.journees().filter((j) => !from || j.date >= from).length;
  });

  protected select(name: 'metrique' | 'periode', value: string): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { [name]: value }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected metricId(): MetricId { return this.metric().id; }
}
