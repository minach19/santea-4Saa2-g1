import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { ChartPoint, formatNumber, niceTicks } from './chart-utils';

const W = 640;
const H = 280;
const M = { l: 48, r: 20, t: 20, b: 36 };

/** Courbe SVG maison : axes, grille, aire dégradée, infobulle au survol, tracé animé. */
@Component({
  selector: 'app-line-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure>
      <svg [attr.viewBox]="'0 0 ' + W + ' ' + H" role="img" [attr.aria-label]="summary()"
           (pointermove)="onMove($event)" (pointerleave)="hover.set(null)">
        <defs>
          <linearGradient [attr.id]="gid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="var(--primary)" stop-opacity=".32" />
            <stop offset="1" stop-color="var(--primary)" stop-opacity="0" />
          </linearGradient>
        </defs>
        @for (t of yTicks(); track t.v) {
          <line class="grid" [attr.x1]="M.l" [attr.x2]="W - M.r" [attr.y1]="t.y" [attr.y2]="t.y" />
          <text class="axis" [attr.x]="M.l - 8" [attr.y]="t.y + 4" text-anchor="end">{{ fmt(t.v) }}</text>
        }
        @for (t of xTicks(); track $index) {
          <text class="axis" [attr.x]="t.px" [attr.y]="H - 12" text-anchor="middle">{{ t.label }}</text>
        }
        @if (coords().length > 1) {
          <path class="area" [attr.d]="areaPath()" [attr.fill]="'url(#' + gid + ')'" />
          <path class="line" pathLength="1" [attr.d]="linePath()" />
        }
        @if (hl(); as h) {
          <line class="guide hl" [attr.x1]="h.px" [attr.x2]="h.px" [attr.y1]="M.t" [attr.y2]="H - M.b" />
          <circle class="dot-hl" [attr.cx]="h.px" [attr.cy]="h.py" r="8" />
        }
        @for (c of coords(); track $index) {
          <circle class="dot" [class.active]="hover() === $index" [attr.cx]="c.px" [attr.cy]="c.py" [attr.r]="hover() === $index ? 6 : 3.5" />
        }
        @if (tip(); as t) {
          <line class="guide" [attr.x1]="t.px" [attr.x2]="t.px" [attr.y1]="M.t" [attr.y2]="H - M.b" />
          <g [attr.transform]="'translate(' + t.bx + ',' + t.by + ')'" class="tip">
            <rect width="132" height="44" rx="8" />
            <text x="10" y="18" class="t1">{{ t.value }}</text>
            <text x="10" y="35" class="t2">{{ t.date }}</text>
          </g>
        }
      </svg>
      <table class="sr-only">
        <caption>{{ summary() }}</caption>
        <tbody>
          @for (p of points(); track $index) { <tr><td>{{ xFormat()(p.x) }}</td><td>{{ fmt(p.y) }} {{ unit() }}</td></tr> }
        </tbody>
      </table>
    </figure>
  `,
  styles: `
    :host { display: block; }
    figure { margin: 0; position: relative; overflow-x: clip; }
    svg { width: 100%; height: auto; overflow: visible; touch-action: pan-y; }
    .grid { stroke: var(--border); stroke-dasharray: 3 5; }
    .axis { fill: var(--muted); font-size: 11px; font-variant-numeric: tabular-nums; }
    .line { fill: none; stroke: var(--primary); stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 1; animation: draw 1.1s var(--ease) both; }
    .area { animation: fade .9s .2s both; }
    .dot { fill: var(--surface); stroke: var(--primary); stroke-width: 2.5; transition: r .15s; }
    .dot.active { fill: var(--primary); }
    .dot-hl { fill: none; stroke: var(--accent); stroke-width: 3; }
    .guide { stroke: var(--muted); stroke-dasharray: 2 4; opacity: .6; }
    .guide.hl { stroke: var(--accent); opacity: .8; }
    .tip rect { fill: var(--navy); stroke: var(--primary); stroke-width: 1; }
    .tip .t1 { fill: #fff; font-weight: 700; font-size: 14px; font-variant-numeric: tabular-nums; }
    .tip .t2 { fill: #B7D3DC; font-size: 11px; }
    @media (max-width: 640px) {
      .axis { font-size: 18px; }
      .tip .t1 { font-size: 18px; }
      .tip .t2 { font-size: 15px; }
    }
    @keyframes draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
  `,
})
export class LineChartComponent {
  readonly points = input.required<ChartPoint[]>();
  readonly unit = input('');
  readonly label = input('Graphique');
  readonly zeroBase = input(true);
  /** x (timestamp) mis en évidence, ex. le résultat courant. */
  readonly highlightX = input<number | null>(null);
  readonly xFormat = input<(n: number) => string>((n) => new Date(n).toLocaleDateString('fr-FR'));

  protected readonly W = W;
  protected readonly H = H;
  protected readonly M = M;
  protected readonly gid = `lc-${Math.random().toString(36).slice(2, 8)}`;
  protected readonly hover = signal<number | null>(null);
  protected readonly fmt = formatNumber;

  private readonly domain = computed(() => {
    const pts = this.points();
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    let x0 = Math.min(...xs), x1 = Math.max(...xs);
    if (x0 === x1) { x0 -= 86_400_000 * 3; x1 += 86_400_000 * 3; }
    let y0 = this.zeroBase() ? Math.min(0, ...ys) : Math.min(...ys);
    let y1 = Math.max(...ys);
    if (y0 === y1) { y0 = y0 - 1; y1 = y1 + 1; }
    const ticks = niceTicks(y0, y1, 4);
    return { x0, x1, y0: ticks[0], y1: ticks[ticks.length - 1], ticks };
  });

  protected readonly yTicks = computed(() => {
    if (!this.points().length) return [];
    const d = this.domain();
    return d.ticks.map((v) => ({ v, y: this.sy(v, d) }));
  });

  protected readonly coords = computed(() => {
    if (!this.points().length) return [];
    const d = this.domain();
    return this.points().map((p) => ({ ...p, px: this.sx(p.x, d), py: this.sy(p.y, d) }));
  });

  protected readonly xTicks = computed(() => {
    const cs = this.coords();
    if (!cs.length) return [];
    const idx = cs.length <= 6
      ? cs.map((_, i) => i)
      : [0, 1, 2, 3, 4].map((k) => Math.round((k * (cs.length - 1)) / 4));
    return [...new Set(idx)].map((i) => ({ x: cs[i].x, px: cs[i].px, label: this.xFormat()(cs[i].x) }));
  });

  protected readonly linePath = computed(() => this.coords().map((c, i) => `${i ? 'L' : 'M'}${c.px} ${c.py}`).join(' '));
  protected readonly areaPath = computed(() => {
    const cs = this.coords();
    if (!cs.length) return '';
    return `${this.linePath()} L${cs[cs.length - 1].px} ${H - M.b} L${cs[0].px} ${H - M.b} Z`;
  });

  protected readonly hl = computed(() => {
    const x = this.highlightX();
    return x == null ? null : this.coords().find((c) => c.x === x) ?? null;
  });

  protected readonly tip = computed(() => {
    const i = this.hover();
    const c = i == null ? null : this.coords()[i];
    if (!c) return null;
    return {
      px: c.px,
      bx: Math.min(Math.max(c.px - 66, M.l), W - M.r - 132),
      by: c.py > 80 ? c.py - 58 : c.py + 14,
      value: `${formatNumber(c.y)}${this.unit() ? ' ' + this.unit() : ''}`,
      date: this.xFormat()(c.x),
    };
  });

  protected readonly summary = computed(() => {
    const ys = this.points().map((p) => p.y);
    if (!ys.length) return `${this.label()} : aucune donnée`;
    return `${this.label()} : ${ys.length} point(s), de ${formatNumber(Math.min(...ys))} à ${formatNumber(Math.max(...ys))} ${this.unit()}`.trim();
  });

  protected onMove(e: PointerEvent): void {
    const cs = this.coords();
    if (!cs.length) return;
    const svg = e.currentTarget as SVGElement;
    const r = svg.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    let best = 0;
    cs.forEach((c, i) => { if (Math.abs(c.px - x) < Math.abs(cs[best].px - x)) best = i; });
    this.hover.set(best);
  }

  private sx(x: number, d: { x0: number; x1: number }): number {
    return M.l + ((x - d.x0) / (d.x1 - d.x0)) * (W - M.l - M.r);
  }
  private sy(y: number, d: { y0: number; y1: number }): number {
    return H - M.b - ((y - d.y0) / (d.y1 - d.y0)) * (H - M.t - M.b);
  }
}
