import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

export interface DonutItem { label: string; value: number; }

const R = 56;
const C = 2 * Math.PI * R;

/** Anneau SVG avec légende ; au-delà de `maxSlices`, le reste est regroupé en « Autres ». */
@Component({
  selector: 'app-donut-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap">
      <svg viewBox="0 0 160 160" role="img" [attr.aria-label]="summary()">
        <circle class="track" cx="80" cy="80" [attr.r]="R" />
        @for (s of slices(); track s.label) {
          <circle class="seg" cx="80" cy="80" [attr.r]="R" [attr.stroke]="s.color"
                  [attr.stroke-dasharray]="s.len + ' ' + (C - s.len)" [attr.stroke-dashoffset]="-s.offset"
                  [style.--c]="C" [style.--d]="($index * 90) + 'ms'"
                  [class.dim]="hover() !== null && hover() !== $index"
                  (pointerenter)="hover.set($index)" (pointerleave)="hover.set(null)" />
        }
        <text x="80" y="78" text-anchor="middle" class="big">{{ total() }}</text>
        <text x="80" y="96" text-anchor="middle" class="small">{{ centerLabel() }}</text>
      </svg>
      <ul>
        @for (s of slices(); track s.label) {
          <li [class.dim]="hover() !== null && hover() !== $index" (pointerenter)="hover.set($index)" (pointerleave)="hover.set(null)">
            <i [style.background]="s.color"></i>
            <span class="lbl">{{ s.label }}</span>
            <span class="num">{{ s.value }} <small>({{ s.pct }}&nbsp;%)</small></span>
          </li>
        }
      </ul>
    </div>
  `,
  styles: `
    .wrap { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr)); gap: 20px; align-items: center; }
    svg { width: 100%; max-width: 180px; height: auto; margin: 0 auto; transform: none; }
    .track { fill: none; stroke: var(--surface-2); stroke-width: 18; }
    .seg { fill: none; stroke-width: 18; transform: rotate(-90deg); transform-origin: 80px 80px; transition: opacity .2s; animation: grow .9s var(--ease) both; animation-delay: var(--d); cursor: default; }
    .seg.dim, li.dim { opacity: .35; }
    .big { fill: var(--text); font-size: 26px; font-weight: 750; font-variant-numeric: tabular-nums; }
    .small { fill: var(--muted); font-size: 10px; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; min-width: 0; }
    li { display: grid; grid-template-columns: 12px minmax(0, 1fr) auto; gap: 8px; align-items: center; font-size: .88rem; transition: opacity .2s; }
    li i { width: 12px; height: 12px; border-radius: 4px; }
    .lbl { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    small { color: var(--muted); }
    @keyframes grow { from { stroke-dasharray: 0 var(--c); } }
    @media (max-width: 480px) { .wrap { grid-template-columns: 1fr; justify-items: center; } svg { max-width: 180px; } ul { width: 100%; } }
  `,
})
export class DonutChartComponent {
  readonly items = input.required<DonutItem[]>();
  readonly maxSlices = input(5);
  readonly centerLabel = input('résultats');

  protected readonly R = R;
  protected readonly C = C;
  protected readonly hover = signal<number | null>(null);

  protected readonly total = computed(() => this.items().reduce((s, i) => s + i.value, 0));

  protected readonly slices = computed(() => {
    const sorted = [...this.items()].filter((i) => i.value > 0).sort((a, b) => b.value - a.value);
    const max = this.maxSlices();
    let list = sorted;
    if (sorted.length > max) {
      const rest = sorted.slice(max - 1).reduce((s, i) => s + i.value, 0);
      list = [...sorted.slice(0, max - 1), { label: 'Autres', value: rest }];
    }
    const total = this.total() || 1;
    let offset = 0;
    return list.map((it, i) => {
      const len = (it.value / total) * C;
      const s = { ...it, len, offset, pct: Math.round((it.value / total) * 100), color: `var(--c${(i % 6) + 1})` };
      offset += len;
      return s;
    });
  });

  protected readonly summary = computed(
    () => 'Répartition : ' + this.slices().map((s) => `${s.label} ${s.value}`).join(', '),
  );
}
