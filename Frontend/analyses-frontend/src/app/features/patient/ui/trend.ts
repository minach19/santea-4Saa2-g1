import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TREND_SYMBOL, TREND_TEXT, Trend } from '../data/series';

/** Variation descriptive (↑ ↓ →), en couleurs neutres : aucune valeur n'est qualifiée de bonne ou mauvaise. */
@Component({
  selector: 'app-pt-trend',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (trend(); as t) {
      <span class="pt-trend">
        <span class="arrow" aria-hidden="true">{{ symbol[t] }}</span>
        <span>{{ text[t] }}</span>
      </span>
    } @else {
      <span class="pt-trend">Premier résultat enregistré</span>
    }
  `,
})
export class TrendComponent {
  readonly trend = input<Trend | null>(null);
  protected readonly symbol = TREND_SYMBOL;
  protected readonly text = TREND_TEXT;
}
