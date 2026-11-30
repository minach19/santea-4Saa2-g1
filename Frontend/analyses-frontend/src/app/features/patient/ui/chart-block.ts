import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ResultatAnalyse } from '../../../core/api/models';
import { LineChartComponent } from '../../../shared/charts/line-chart';
import { parseIsoDate } from '../../../core/util/dates';

/** Courbe d'évolution d'une analyse (résultats d'un même patient). */
@Component({
  selector: 'app-pt-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LineChartComponent],
  template: `
    <app-line-chart [points]="points()" [unit]="unit()" [label]="label()" [zeroBase]="false"
                    [highlightX]="highlightX()" />
  `,
})
export class ChartBlockComponent {
  /** Du plus ancien au plus récent. */
  readonly results = input.required<ResultatAnalyse[]>();
  readonly label = input('Évolution');
  /** Id du résultat à mettre en évidence. */
  readonly highlightId = input<number | null>(null);

  protected readonly unit = computed(() => this.results()[0]?.analyse.unite ?? '');
  protected readonly points = computed(() =>
    this.results().map((r) => ({ x: parseIsoDate(r.dateResultat), y: r.valeur })),
  );
  protected readonly highlightX = computed(() => {
    const id = this.highlightId();
    const r = id == null ? undefined : this.results().find((x) => x.id === id);
    return r ? parseIsoDate(r.dateResultat) : null;
  });}
