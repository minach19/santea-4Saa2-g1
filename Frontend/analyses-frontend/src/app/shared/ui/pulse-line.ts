import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Motif ECG décoratif : une ligne de fond + une impulsion qui la parcourt. */
@Component({
  selector: 'app-pulse-line',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="pl-grad" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stop-color="#0F9D8F" />
          <stop offset="1" stop-color="#22B8CF" />
        </linearGradient>
      </defs>
      <path class="base" pathLength="100" d="M0 30H70L82 30L92 12L104 50L116 4L128 44L138 30H210L220 30L228 18L238 42L246 30H400" />
      <path class="beat" pathLength="100" d="M0 30H70L82 30L92 12L104 50L116 4L128 44L138 30H210L220 30L228 18L238 42L246 30H400" />
    </svg>
  `,
  styles: `
    :host { display: block; }
    svg { width: 100%; height: 100%; overflow: visible; }
    path { fill: none; stroke-linecap: round; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
    .base { stroke: currentColor; opacity: .22; stroke-width: 1.5; }
    .beat { stroke: url(#pl-grad); stroke-width: 2.5; stroke-dasharray: 22 78; animation: beat 3.6s linear infinite; }
    @keyframes beat { from { stroke-dashoffset: 22; } to { stroke-dashoffset: -78; } }
  `,
})
export class PulseLineComponent {}
