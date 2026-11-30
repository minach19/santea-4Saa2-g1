import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg class="mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient [attr.id]="gid" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#0F9D8F" />
          <stop offset="1" stop-color="#22B8CF" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" [attr.fill]="'url(#' + gid + ')'" />
      <path d="M4 17h6l3-8 5 15 3-9 2 2h5" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
    <span class="word"><strong>SANTÉA</strong></span>
  `,
  styles: `
    :host { display: inline-flex; align-items: center; gap: 10px; }
    .mark { width: 36px; height: 36px; filter: drop-shadow(0 4px 10px rgba(15, 157, 143, .45)); }
    .word { display: inline-flex; align-items: baseline; gap: 6px; font-size: 1.1rem; letter-spacing: .01em; }
    strong { font-weight: 800; letter-spacing: .06em; }
  `,
})
export class LogoComponent {
  /** Identifiant propre à chaque instance (le logo peut apparaître deux fois dans une page, ex. impression). */
  protected readonly gid = `logo-${Math.random().toString(36).slice(2, 8)}`;
}
