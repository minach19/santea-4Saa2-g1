import { Component, ViewEncapsulation, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router, RouterOutlet } from '@angular/router';
import { NotificationService } from './shared/notification.service';

/** Cadre des pages Coaching dans la coque du personnel : messages et page courante (navigation et déconnexion : StaffShell). */
@Component({
  selector: 'app-coaching-shell',
  encapsulation: ViewEncapsulation.None,
  imports: [RouterOutlet],
  template: `
    <div class="page coaching">
      <div class="messages" aria-live="polite">
        @if (notifications.message(); as message) {
          <div class="notice" [class.notice-error]="message.type === 'erreur'">
            <span>{{ message.texte }}</span>
            <button type="button" class="notice-close" aria-label="Fermer le message" (click)="notifications.fermer()">×</button>
          </div>
        }
      </div>
      <router-outlet />
    </div>
  `,
  styleUrl: './coaching.css',
})
export class CoachingShell {
  protected readonly notifications = inject(NotificationService);

  constructor() {
    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe((e) => {
        if (e instanceof NavigationStart) this.notifications.surNavigation();
      });
  }
}
