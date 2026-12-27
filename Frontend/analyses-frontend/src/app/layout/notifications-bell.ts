import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { filter, fromEvent, interval, merge } from 'rxjs';
import { ModuleNotification, NotificationApi, NotificationSante } from '../core/api/notification.api';
import { PushService } from '../core/push/push.service';
import { ToastService } from '../core/ui/toast.service';
import { PatientData } from '../features/patient/data/patient-data';
import { IconComponent } from '../shared/ui/icon';

const REFRESH_MS = 45_000;

/** Icône et couleur de chaque module, les mêmes que dans le menu. */
const LOOK: Record<ModuleNotification, { icon: string; color: string }> = {
  ANALYSES: { icon: 'flask', color: 'var(--mod-analyses)' },
  SANTE: { icon: 'heart', color: 'var(--mod-sante)' },
  SYMPTOMES: { icon: 'activity', color: 'var(--mod-sante)' },
  VIGILANCE: { icon: 'shield', color: 'var(--mod-sante)' },
  RENDEZ_VOUS: { icon: 'calendar', color: 'var(--mod-rdv)' },
  RENDEZ_VOUS_NUTRITION: { icon: 'calendar', color: 'var(--mod-rdv)' },
  NUTRITION: { icon: 'leaf', color: 'var(--mod-nutrition)' },
  NUTRITION_BILAN: { icon: 'target', color: 'var(--mod-nutrition)' },
  COACHING: { icon: 'dumbbell', color: 'var(--mod-coach)' },
  PHARMACIE: { icon: 'pill', color: 'var(--mod-pharmacie)' },
  PHARMACIE_DEMANDE: { icon: 'clipboard', color: 'var(--mod-pharmacie)' },
};

/** Cloche du pharmacien (demandes de réservation) et du patient : analyses, santé quotidienne, symptômes, rendez-vous, nutrition, coaching et pharmacie, et activation des notifications Firebase sur ce navigateur. */
@Component({
  selector: 'app-notifications-bell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, IconComponent],
  host: { '(document:keydown.escape)': 'close(true)', '(document:click)': 'outside($event)' },
  template: `
    <button #trigger type="button" class="btn-icon" aria-haspopup="dialog" [attr.aria-expanded]="open()"
            [attr.aria-label]="unread() ? 'Notifications, ' + unread() + ' non lue(s)' : 'Notifications'" (click)="toggle()">
      <app-icon name="bell" />
      @if (unread()) { <span class="dot" aria-hidden="true">{{ unread() > 9 ? '9+' : unread() }}</span> }
    </button>
    @if (open()) {
      <section class="panel" role="dialog" aria-label="Notifications">
        <header>
          <h2>Notifications</h2>
          @if (unread()) { <button type="button" class="all" (click)="readAll()">Tout marquer comme lu</button> }
        </header>
        <ul>
          @for (n of items(); track n.id) {
            <li>
              <button type="button" class="item" [class.new]="!n.lue" (click)="show(n)">
                <span class="ico" [style.--c]="look(n).color"><app-icon [name]="look(n).icon" size="sm" /></span>
                <span class="txt"><strong>{{ n.titre }}</strong><span>{{ n.message }}</span><small>{{ n.dateCreation | date: 'dd/MM/yyyy à HH:mm' }}</small></span>
              </button>
            </li>
          } @empty {
            <li class="none">{{ failed() ? 'Notifications indisponibles pour le moment.' : 'Aucune notification.' }}</li>
          }
        </ul>
        @switch (push.state()) {
          @case ('ask') {
            <footer>
              <p>Soyez prévenu même quand le site est fermé.</p>
              <button type="button" class="btn btn-primary btn-sm" [disabled]="busy()" (click)="enable()"><app-icon name="bell" size="sm" /> Activer</button>
            </footer>
          }
          @case ('brave') {
            <footer class="steps">
              <p><strong>Brave bloque les notifications.</strong> Ouvrez <code>brave://settings/privacy</code>, activez « Use Google services for push messaging », puis relancez Brave.</p>
              <button type="button" class="btn btn-ghost btn-sm" (click)="copy()">Copier l’adresse</button>
              <button type="button" class="btn btn-primary btn-sm" [disabled]="busy()" (click)="enable()">Réessayer</button>
            </footer>
          }
          @case ('denied') { <footer><p>Les notifications sont bloquées pour ce site dans votre navigateur.</p></footer> }
          @case ('on') { <footer><p class="ok"><app-icon name="check" size="sm" /> Notifications activées sur ce navigateur.</p></footer> }
        }
      </section>
    }
  `,
  styles: `
    :host { position: relative; display: inline-flex; flex: none; }
    .btn-icon { position: relative; }
    .dot { position: absolute; top: 0; right: 0; display: grid; place-items: center; box-sizing: border-box; min-width: 18px; height: 18px; padding: 0 4px; border-radius: 99px; background: #D92D3A; box-shadow: 0 0 0 2px var(--surface); color: #fff; font-size: .66rem; font-weight: 750; line-height: 1; }
    .panel { position: absolute; right: 0; top: calc(100% + 10px); z-index: 60; width: 360px; border: 1px solid var(--border); border-radius: 18px; background: var(--surface); box-shadow: var(--shadow-3); overflow: hidden; animation: drop .18s var(--ease) both; }
    header { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 54px; padding: 0 16px; border-bottom: 1px solid var(--border); }
    h2 { margin: 0; font-size: 1.05rem; }
    .all { min-height: 36px; padding: 0; border: 0; background: none; color: var(--link); font: inherit; font-size: .84rem; font-weight: 650; }
    .all:hover { text-decoration: underline; }
    li + li { margin-top: 4px; }
    ul { max-height: min(380px, 55vh); margin: 0; padding: 8px; overflow-y: auto; list-style: none; }
    .item { display: flex; gap: 12px; width: 100%; padding: 12px 10px; border: 0; border-radius: 12px; background: transparent; color: var(--text); font: inherit; text-align: left; }
    .item:hover { background: var(--surface-2); }
    .item.new { background: var(--tint); }
    .ico { display: grid; place-items: center; flex: none; width: 36px; height: 36px; border-radius: 12px; color: var(--c); background: color-mix(in srgb, var(--c) 16%, transparent); }
    .txt { display: grid; gap: 2px; min-width: 0; font-size: .9rem; line-height: 1.4; }
    .txt small { color: var(--muted); font-size: .78rem; }
    .item.new strong::after { content: ''; display: inline-block; width: 8px; height: 8px; margin-left: 8px; border-radius: 50%; background: var(--primary); }
    .none { padding: 28px 12px; color: var(--muted); font-size: .92rem; text-align: center; }
    footer { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 16px; border-top: 1px solid var(--border); background: var(--surface-2); }
    footer p { margin: 0; color: var(--muted); font-size: .84rem; line-height: 1.4; }
    footer .btn { flex: none; }
    .steps { flex-wrap: wrap; justify-content: flex-start; }
    .steps p { flex-basis: 100%; }
    .steps strong { color: var(--text); }
    .steps code { color: var(--text); font-size: .95em; user-select: all; }
    .ok { display: flex; align-items: center; gap: 8px; }
    @keyframes drop { from { opacity: 0; transform: translateY(-6px) scale(.98); } }
    @media (max-width: 560px) { .panel { position: fixed; left: 12px; right: 12px; top: 72px; width: auto; } }
    @media (prefers-reduced-motion: reduce) { .panel { animation: none; } }
  `,
})
export class NotificationsBellComponent {
  protected readonly push = inject(PushService);
  private readonly api = inject(NotificationApi);
  private readonly data = inject(PatientData);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly trigger = viewChild<ElementRef<HTMLButtonElement>>('trigger');

  protected readonly open = signal(false);
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);
  protected readonly items = signal<NotificationSante[]>([]);
  protected readonly unread = computed(() => this.items().filter((n) => !n.lue).length);

  protected readonly look = (n: NotificationSante) => LOOK[n.module] ?? LOOK.ANALYSES;

  constructor() {
    this.load();
    void this.push.init();
    merge(interval(REFRESH_MS), fromEvent(document, 'visibilitychange'), this.push.received)
      .pipe(filter(() => document.visibilityState === 'visible'), takeUntilDestroyed())
      .subscribe(() => this.load());
  }

  protected toggle(): void {
    this.open.update((o) => !o);
    if (this.open()) this.load();
  }

  protected close(focus = false): void {
    if (focus && this.open()) this.trigger()?.nativeElement.focus();
    this.open.set(false);
  }

  protected outside(event: Event): void {
    if (!event.composedPath().includes(this.host.nativeElement)) this.close();
  }

  protected show(n: NotificationSante): void {
    this.close();
    if (!n.lue) {
      this.items.update((l) => l.map((x) => (x.id === n.id ? { ...x, lue: true } : x)));
      this.api.markRead(n.id).subscribe({ error: () => this.load() });
    }
    if (n.resultatId !== null) this.data.reload(); // le résultat annoncé peut être plus récent que la liste déjà en mémoire
    void this.router.navigateByUrl(n.lien);
  }

  protected readAll(): void {
    this.items.update((l) => l.map((n) => ({ ...n, lue: true })));
    this.api.markAllRead().subscribe({ error: () => this.load() });
  }

  protected async enable(): Promise<void> {
    this.busy.set(true);
    const ok = await this.push.enable();
    this.busy.set(false);
    if (ok) this.toast.success('Notifications activées.');
    else if (this.push.state() === 'ask') this.toast.error('Activation impossible pour le moment.');
  }

  /** Une page web n'a pas le droit d'ouvrir une adresse brave:// : l'utilisateur la colle lui-même. */
  protected async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText('brave://settings/privacy');
      this.toast.success('Adresse copiée : collez-la dans un nouvel onglet.');
    } catch {
      this.toast.error('Copie impossible : sélectionnez l’adresse à la main.');
    }
  }

  private load(): void {
    this.api.list().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (l) => { this.items.set(l); this.failed.set(false); },
      error: () => this.failed.set(true),
    });
  }
}
