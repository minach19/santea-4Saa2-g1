import { Injectable, signal } from '@angular/core';

/** État d'ouverture de la palette de commandes (Ctrl+K). */
@Injectable({ providedIn: 'root' })
export class PaletteService {
  readonly open = signal(false);

  toggle(): void { this.open.update((o) => !o); }
  close(): void { this.open.set(false); }
}
