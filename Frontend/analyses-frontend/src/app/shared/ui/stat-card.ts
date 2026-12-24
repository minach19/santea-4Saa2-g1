import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from './icon';

/** Carte de statistique descriptive, avec l'accent du module qui la présente. */
@Component({
  selector: 'app-stat-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div class="card kpi" [style.--acc]="accent()">
      <span class="kpi-icon"><app-icon [name]="icon()" /></span>
      <span class="kpi-label">{{ label() }}</span>
      <span class="kpi-value num">{{ value() }}</span>
      @if (hint()) { <span class="hint">{{ hint() }}</span> }
    </div>
  `,
  styles: `
    /* Même hauteur pour toutes les cartes d'une rangée, avec ou sans précision en dessous. */
    :host { display: block; height: 100%; }
    .kpi { height: 100%; align-content: start; }
    .kpi-icon { color: var(--acc); background: color-mix(in srgb, var(--acc) 16%, transparent); }
    .kpi::after { background: radial-gradient(circle, color-mix(in srgb, var(--acc) 22%, transparent), transparent 70%); }
    .hint { color: var(--muted); font-size: .85rem; }
  `,
})
export class StatCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly icon = input('activity');
  readonly hint = input('');
  /** Variable CSS d'accent, ex. `var(--mod-rdv)`. */
  readonly accent = input('var(--primary)');
}
