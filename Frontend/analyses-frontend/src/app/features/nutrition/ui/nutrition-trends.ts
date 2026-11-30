import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { JourneeSante } from '../../../core/api/sante.models';
import { LineChartComponent } from '../../../shared/charts/line-chart';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { StatCardComponent } from '../../../shared/ui/stat-card';
import { METRICS, Metric, MetricId, PeriodId, describe, seriesOf } from '../../sante/data/sante-utils';

const IDS: readonly MetricId[] = ['calories', 'eauBue', 'poids', 'imc'];
const PERIOD_CHOICES: readonly { id: PeriodId; label: string }[] = [
  { id: '30j', label: '30 jours' },
  { id: '90j', label: '90 jours' },
  { id: 'tout', label: 'Tout' },
];

@Component({
  selector: 'app-nutrition-trends',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, LineChartComponent, EmptyStateComponent, StatCardComponent],
  template: `
    <div class="controls">
      <div class="field">
        <label for="nt-metric">Grandeur</label>
        <select id="nt-metric" class="select" #sel (change)="metricId.set(sel.value)">
          @for (m of metrics; track m.id) {
            <option [value]="m.id" [selected]="m.id === metric().id">{{ m.label }}@if (m.unit) { ({{ m.unit }}) }</option>
          }
        </select>
      </div>
      <div class="seg" role="group" aria-label="Période">
        @for (p of periods; track p.id) {
          <button type="button" [attr.aria-pressed]="period() === p.id" (click)="period.set(p.id)">{{ p.label }}</button>
        }
      </div>
    </div>

    @if (points().length === 0) {
      <app-empty-state art="chart" title="Aucune valeur sur cette période"
        [message]="'Aucune valeur de « ' + metric().label + ' » n’a été saisie sur cette période.'" />
    } @else {
      <div class="card">
        <app-line-chart [points]="chartPoints()" [unit]="metric().unit" [label]="'Évolution : ' + metric().label" [zeroBase]="false" />
      </div>
      @if (stats(); as s) {
        <div class="stats">
          <app-stat-card label="Minimum" [value]="(s.min | number: '1.0-1') + unitSuffix()" icon="arrow-down" accent="var(--mod-nutrition)" />
          <app-stat-card label="Maximum" [value]="(s.max | number: '1.0-1') + unitSuffix()" icon="arrow-up" accent="var(--mod-nutrition)" />
          <app-stat-card label="Moyenne" [value]="(s.avg | number: '1.0-1') + unitSuffix()" icon="activity" accent="var(--mod-nutrition)"
            [hint]="s.count + ' valeur' + (s.count > 1 ? 's' : '')" />
          <app-stat-card label="Dernière valeur" [value]="(s.last | number: '1.0-1') + unitSuffix()" icon="check" accent="var(--mod-nutrition)" />
        </div>
      }
    }
  `,
  styles: `
    :host { --acc: var(--mod-nutrition); display: grid; gap: var(--s3); }
    .controls { display: flex; flex-wrap: wrap; gap: var(--s2); align-items: flex-end; }
    .controls .field { margin: 0; min-width: 220px; }
    .seg { display: inline-flex; flex-wrap: wrap; gap: 6px; padding: 5px; border-radius: 999px; background: var(--surface-2); }
    .seg button { min-height: 40px; padding: 0 16px; border: 0; border-radius: 999px; background: transparent; color: var(--muted); font-weight: 600; }
    .seg button[aria-pressed='true'] { background: var(--surface); color: var(--link); box-shadow: var(--shadow-1); }
    .stats { display: grid; gap: var(--s2); grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); }
  `,
})
export class NutritionTrendsComponent {
  readonly journees = input.required<JourneeSante[]>();

  protected readonly metrics: readonly Metric[] = METRICS.filter((m) => IDS.includes(m.id));
  protected readonly periods = PERIOD_CHOICES;
  protected readonly metricId = signal<string>('calories');
  protected readonly period = signal<PeriodId>('90j');

  protected readonly metric = computed<Metric>(() => this.metrics.find((m) => m.id === this.metricId()) ?? this.metrics[0]);
  protected readonly points = computed(() => seriesOf(this.journees(), this.metric(), this.period()));
  protected readonly chartPoints = computed(() => this.points().map((p) => ({ x: p.x, y: p.y })));
  protected readonly stats = computed(() => describe(this.points()));
  protected readonly unitSuffix = computed(() => (this.metric().unit ? ' ' + this.metric().unit : ''));
}
