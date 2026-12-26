import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** État vide avec illustration SVG maison (fiole, loupe, courbe). */
@Component({
  selector: 'app-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="state rise">
      @switch (art()) {
        @case ('search') {
          <svg class="art" viewBox="0 0 140 110" aria-hidden="true">
            <ellipse cx="70" cy="100" rx="46" ry="6" fill="var(--surface-2)" />
            <circle cx="62" cy="48" r="30" fill="var(--tint)" stroke="var(--primary)" stroke-width="5" />
            <path d="M84 70l26 26" stroke="var(--primary-strong)" stroke-width="9" stroke-linecap="round" />
            <path d="M42 50h10l5-12 7 24 5-12h8" fill="none" stroke="var(--accent)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        }
        @case ('chart') {
          <svg class="art" viewBox="0 0 140 110" aria-hidden="true">
            <rect x="14" y="14" width="112" height="78" rx="12" fill="var(--tint)" stroke="var(--border)" stroke-width="2" />
            <path d="M26 74l22-20 20 10 26-30 20 14" fill="none" stroke="var(--primary)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
            <circle cx="114" cy="38" r="5" fill="var(--accent)" />
            <ellipse cx="70" cy="102" rx="44" ry="5" fill="var(--surface-2)" />
          </svg>
        }
        @default {
          <svg class="art" viewBox="0 0 140 110" aria-hidden="true">
            <ellipse cx="70" cy="102" rx="40" ry="6" fill="var(--surface-2)" />
            <path d="M58 12h24" stroke="var(--primary-strong)" stroke-width="6" stroke-linecap="round" />
            <path d="M62 14v32L34 88a8 8 0 0 0 7 12h58a8 8 0 0 0 7-12L78 46V14" fill="var(--tint)" stroke="var(--primary)" stroke-width="5" stroke-linejoin="round" />
            <path d="M44 74h52l10 14a4 4 0 0 1-3.5 6h-65A4 4 0 0 1 34 88z" fill="var(--primary)" opacity=".85" />
            <circle cx="60" cy="64" r="4" fill="var(--accent)" />
            <circle cx="78" cy="56" r="3" fill="var(--accent)" />
            <circle cx="70" cy="40" r="2.5" fill="var(--accent)" />
          </svg>
        }
      }
      <h3>{{ title() }}</h3>
      <p>{{ message() }}</p>
      <div class="row"><ng-content /></div>
    </div>
  `,
})
export class EmptyStateComponent {
  readonly title = input.required<string>();
  readonly message = input('');
  readonly art = input<'flask' | 'search' | 'chart'>('flask');
}
