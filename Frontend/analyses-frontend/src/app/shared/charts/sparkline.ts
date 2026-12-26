import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Mini-courbe SVG (tendance). */
@Component({
  selector: 'app-sparkline',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg [attr.viewBox]="'0 0 ' + w + ' ' + h" role="img" [attr.aria-label]="label()">
      @if (path(); as p) {
        <path class="area" [attr.d]="p.area" />
        <path class="line" pathLength="1" [attr.d]="p.line" />
        <circle class="end" [attr.cx]="p.ex" [attr.cy]="p.ey" r="3.5" />
      }
    </svg>
  `,
  styles: `
    :host { display: inline-block; width: 120px; }
    svg { width: 100%; height: auto; overflow: visible; }
    .line { fill: none; stroke: var(--primary); stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 1; animation: draw .9s var(--ease) both; }
    .area { fill: color-mix(in srgb, var(--primary) 14%, transparent); stroke: none; }
    .end { fill: var(--primary); stroke: var(--surface); stroke-width: 2; }
    @keyframes draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
  `,
})
export class SparklineComponent {
  readonly values = input.required<number[]>();
  readonly label = input('Tendance');

  protected readonly w = 120;
  protected readonly h = 40;

  protected readonly path = computed(() => {
    const v = this.values();
    if (!v.length) return null;
    const pad = 5;
    const min = Math.min(...v), max = Math.max(...v);
    const span = max - min || 1;
    const pts = v.map((y, i) => ({
      x: v.length === 1 ? this.w / 2 : pad + (i / (v.length - 1)) * (this.w - 2 * pad),
      y: v.length === 1 ? this.h / 2 : this.h - pad - ((y - min) / span) * (this.h - 2 * pad),
    }));
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const last = pts[pts.length - 1];
    return {
      line,
      area: `${line} L${last.x} ${this.h} L${pts[0].x} ${this.h} Z`,
      ex: last.x,
      ey: last.y,
    };
  });
}
