import { Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NavigationStart,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';

import { NotificationService } from './shared/notification.service';

/** Cadre commun des pages Coaching : en-tête, messages et page courante. */
@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <div class="coaching">
      <header class="topbar">
        <a class="brand" routerLink="/programmes" aria-label="Santea Coaching, accueil">
          <span class="brand-mark" aria-hidden="true">S</span>
          <span>santea<span class="brand-dot">.</span></span>
        </a>
        <nav class="topnav" aria-label="Navigation principale">
          <a routerLink="/programmes" routerLinkActive="actif" ariaCurrentWhenActive="page"
            >Programmes sportifs</a
          >
        </nav>
      </header>

      <main>
        <div class="messages" aria-live="polite">
          @if (notifications.message(); as message) {
            <div class="notice" [class.notice-error]="message.type === 'erreur'">
              <span>{{ message.texte }}</span>
              <button
                type="button"
                class="notice-close"
                aria-label="Fermer le message"
                (click)="notifications.fermer()"
              >
                ×
              </button>
            </div>
          }
        </div>
        <router-outlet />
        <footer>SANTEA · COACHING SPORTIF</footer>
      </main>
    </div>
  `,
})
export class CoachingShell {
  readonly notifications = inject(NotificationService);

  constructor() {
    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe((e) => {
        if (e instanceof NavigationStart) this.notifications.surNavigation();
      });
  }
}
