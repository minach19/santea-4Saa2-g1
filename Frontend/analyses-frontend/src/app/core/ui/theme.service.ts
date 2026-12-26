import { Injectable, signal } from '@angular/core';

export type Theme = 'light' | 'dark';
const KEY = 'santea-theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly theme = signal<Theme>(this.initial());

  constructor() { this.apply(this.theme()); }

  toggle(): void {
    const next: Theme = this.theme() === 'dark' ? 'light' : 'dark';
    this.theme.set(next);
    this.apply(next);
    try { localStorage.setItem(KEY, next); } catch { /* stockage indisponible */ }
  }

  private initial(): Theme {
    try {
      const s = localStorage.getItem(KEY);
      if (s === 'light' || s === 'dark') return s;
    } catch { /* ignore */ }
    return 'light';
  }

  private apply(t: Theme): void { document.documentElement.setAttribute('data-theme', t); }
}
