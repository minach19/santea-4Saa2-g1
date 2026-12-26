import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Area } from '../core/nav/areas';
import { AuthSession } from '../core/session/auth-session';
import { initials } from '../core/util/dates';
import { IconComponent } from '../shared/ui/icon';
import { UserAvatarComponent } from '../shared/ui/user-avatar';

const ROLES: Record<Area, string> = {
  patient: 'Patient', admin: 'Administration', medecin: 'Médecin', nutritionniste: 'Nutritionniste', coach: 'Coach sportif', pharmacien: 'Pharmacien',
};

/** Avatar rond de la barre du haut : ouvre l'identité, le lien vers le profil et la déconnexion. */
@Component({
  selector: 'app-profile-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, UserAvatarComponent],
  host: { '(document:keydown.escape)': 'close(true)', '(document:click)': 'outside($event)' },
  template: `
    @if (session.user(); as u) {
      <button #trigger type="button" class="trigger" [class.on]="open()" aria-haspopup="menu" [attr.aria-expanded]="open()"
              [attr.aria-label]="'Compte de ' + u.prenom + ' ' + u.nom" (click)="open.set(!open())">
        <app-user-avatar [userId]="u.id" [initials]="letters()" />
        <app-icon class="chev" name="chevron-down" size="sm" />
      </button>
      @if (open()) {
        <div class="panel" role="menu" aria-label="Mon compte">
          <div class="id">
            <app-user-avatar [userId]="u.id" [initials]="letters()" />
            <div class="txt">
              <strong>{{ u.prenom }} {{ u.nom }}</strong>
              <small>{{ u.email }}</small>
              <span class="role">{{ role() }}</span>
            </div>
          </div>
          <a role="menuitem" [routerLink]="'/' + area() + '/profil'" (click)="close()"><app-icon name="user" size="sm" /> Mon profil</a>
          <button type="button" role="menuitem" class="out" (click)="close(); signOut.emit()"><app-icon name="logout" size="sm" /> Se déconnecter</button>
        </div>
      }
    }
  `,
  styles: `
    :host { position: relative; display: inline-flex; flex: none; }
    .trigger { display: inline-flex; align-items: center; gap: 4px; min-height: 44px; padding: 2px 8px 2px 2px; border: 1px solid transparent; border-radius: 999px; background: transparent; color: var(--muted); transition: background-color .2s, border-color .2s; }
    .trigger:hover, .trigger.on { background: var(--surface-2); border-color: var(--border); color: var(--text); }
    .trigger app-user-avatar { --size: 38px; }
    .chev { transition: transform .2s var(--ease); }
    .on .chev { transform: rotate(180deg); }
    app-user-avatar { display: inline-flex; border-radius: 50%; box-shadow: 0 0 0 2px var(--surface), 0 0 0 4px color-mix(in srgb, var(--primary) 55%, transparent); }
    .panel { position: absolute; right: 0; top: calc(100% + 10px); z-index: 60; width: min(290px, calc(100vw - 24px)); padding: 8px; border: 1px solid var(--border); border-radius: 18px; background: var(--surface); box-shadow: var(--shadow-3); animation: drop .18s var(--ease) both; transform-origin: top right; }
    .id { --size: 52px; display: flex; align-items: center; gap: 14px; margin-bottom: 8px; padding: 14px 12px; border-radius: 12px; background: linear-gradient(135deg, var(--tint), color-mix(in srgb, var(--accent) 14%, var(--surface))); }
    .txt { display: grid; justify-items: start; gap: 2px; min-width: 0; line-height: 1.3; }
    .txt strong, .txt small { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .txt strong { font-size: 1rem; }
    .txt small { color: var(--muted); font-size: .82rem; }
    .role { margin-top: 4px; padding: 2px 10px; border-radius: 99px; background: color-mix(in srgb, var(--primary) 18%, transparent); color: var(--link); font-size: .75rem; font-weight: 700; }
    .panel > a, .panel > button { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 44px; padding: 0 12px; border: 0; border-radius: 10px; background: transparent; color: var(--text); font: inherit; font-size: .95rem; font-weight: 600; text-align: left; text-decoration: none; }
    .panel > a:hover { background: var(--surface-2); }
    .panel > .out { color: var(--danger-text); }
    .panel > .out:hover { background: var(--danger-bg); }
    @media (max-width: 560px) { .chev { display: none !important; } .trigger { padding: 2px; } }
    @keyframes drop { from { opacity: 0; transform: translateY(-6px) scale(.98); } }
    @media (prefers-reduced-motion: reduce) { .panel { animation: none; } .chev { transition: none; } }
  `,
})
export class ProfileMenuComponent {
  readonly area = input.required<Area>();
  readonly signOut = output<void>();
  protected readonly session = inject(AuthSession);
  protected readonly open = signal(false);
  protected readonly role = computed(() => ROLES[this.area()]);
  protected readonly letters = computed(() => initials(this.session.user()?.nom, this.session.user()?.prenom));
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly trigger = viewChild<ElementRef<HTMLButtonElement>>('trigger');

  protected close(focus = false): void {
    if (focus && this.open()) this.trigger()?.nativeElement.focus();
    this.open.set(false);
  }

  protected outside(event: Event): void {
    if (!event.composedPath().includes(this.host.nativeElement)) this.close();
  }
}
