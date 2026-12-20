import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NavigationStart,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';

import { AuthService } from '../../core/services/auth.service';
import { UserService } from '../../core/services/user.service';
import { NotificationService } from './shared/notification.service';

/**
 * Cadre de l'espace Coach sportif : en-tête, messages et page courante.
 * Les styles sont dans coaching.css (déclaré dans angular.json), limités à .coaching.
 */
import { NotificationBell } from '../../shared/notification-bell/notification-bell';

@Component({
  selector: 'app-coach-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, NotificationBell],
  template: `
    <div class="coaching">
      <header class="topbar">
        <a class="brand" routerLink="/coach/programmes" aria-label="Santéa Coach sportif, accueil">
          <span class="brand-mark" aria-hidden="true">S</span>
          <span>santea<span class="brand-dot">.</span></span>
        </a>
        <nav class="topnav" aria-label="Navigation de l'espace coach">
          <a routerLink="/coach/programmes" routerLinkActive="actif" ariaCurrentWhenActive="page"
            >Programmes sportifs</a
          >
          @if (connecte) {
            <app-notification-bell />
          }
          @if (nom(); as nom) {
            <span class="coach-nom">{{ nom }}</span>
          }
          @if (connecte) {
            <button type="button" class="coach-deconnexion" (click)="deconnecter()">
              Déconnexion
            </button>
          }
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
export class CoachLayout {
  readonly notifications = inject(NotificationService);
  private readonly auth = inject(AuthService);

  /** Session Keycloak ouverte (même logique que les autres espaces). */
  readonly connecte = this.auth.isAuthenticated();
  /** Prénom et nom du coach connecté, lus dans User Service ; vide sans session. */
  readonly nom = signal('');

  constructor() {
    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe((e) => {
        if (e instanceof NavigationStart) this.notifications.surNavigation();
      });

    if (this.connecte) {
      inject(UserService)
        .getMe()
        .pipe(takeUntilDestroyed())
        .subscribe({
          next: (u) => this.nom.set([u.prenom, u.nom].filter(Boolean).join(' ')),
          error: () => this.nom.set(''),
        });
    }
  }

  deconnecter(): void {
    void this.auth.logout();
  }
}
