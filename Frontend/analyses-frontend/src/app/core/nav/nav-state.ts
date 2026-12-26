import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { AREA_MODULES, Area, ModuleNav, isModuleActive } from './areas';

/** URL courante et module actif de chaque zone (partagés par les shells et le sélecteur de module). */
@Injectable({ providedIn: 'root' })
export class NavState {
  private readonly router = inject(Router);
  readonly url = toSignal(
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map((e) => e.urlAfterRedirects)),
    { initialValue: this.router.url },
  );

  /** Module actif de la zone d'après l'URL (à lire dans un computed ou un template). */
  currentModule(area: Area): ModuleNav | null {
    return AREA_MODULES[area].find((m) => isModuleActive(area, m, this.url())) ?? AREA_MODULES[area][0] ?? null;
  }
}
