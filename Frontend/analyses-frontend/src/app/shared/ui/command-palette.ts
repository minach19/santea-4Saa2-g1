import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Subject, catchError, debounceTime, distinctUntilChanged, map, of, switchMap } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { AREA_MODULES, Area } from '../../core/nav/areas';
import { NavState } from '../../core/nav/nav-state';
import { MesPatientsApi } from '../../core/api/mes-patients.api';
import { UserApi } from '../../core/api/user.api';
import { User } from '../../core/api/user.models';
import { PaletteService } from '../../core/ui/palette.service';
import { IconComponent } from './icon';

interface Command {
  id: string;
  label: string;
  group: string;
  icon: string;
  /** Commandes de navigation (routerLink) et paramètres de requête éventuels. */
  link: string[];
  query?: Record<string, string>;
  /** Texte supplémentaire pris en compte par la recherche. */
  keywords?: string;
}

const AREAS: readonly { area: Area; label: string }[] = [
  { area: 'patient', label: 'Espace patient' },
  { area: 'medecin', label: 'Espace médecin' },
  { area: 'admin', label: 'Espace administration' },
  { area: 'nutritionniste', label: 'Espace nutritionniste' },
  { area: 'coach', label: 'Espace coach' },
  { area: 'pharmacien', label: 'Espace pharmacien' },
];

function normalize(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * Palette de commandes (Ctrl+K ou ⌘K) : saute vers n'importe quelle page de la zone courante et, pour le personnel,
 * ouvre une fiche par son numéro ou son nom : ses patients pour un médecin, tous les comptes pour l'administration.
 */
@Component({
  selector: 'app-command-palette',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  host: { '(document:keydown)': 'onGlobalKey($event)' },
  template: `
    @if (palette.open()) {
      <div class="scrim" (click)="close()"></div>
      <div class="box" role="dialog" aria-modal="true" aria-label="Palette de commandes">
        <div class="field">
          <app-icon name="search" />
          <input #input class="in" type="text" role="combobox" aria-expanded="true" aria-controls="cp-list" aria-autocomplete="list"
                 [attr.aria-activedescendant]="activeId()" placeholder="Aller à une page, ouvrir un patient (n° ou nom)…"
                 autocomplete="off" [value]="query()" (input)="onInput(input.value)" (keydown)="onKey($event)" />
          <kbd>Échap</kbd>
        </div>
        <ul id="cp-list" class="list" role="listbox" aria-label="Résultats">
          @for (c of results(); track c.id; let i = $index) {
            <li role="option" [id]="'cp-' + i" [attr.aria-selected]="i === active()" [class.on]="i === active()"
                (click)="run(c)" (mousemove)="active.set(i)">
              <app-icon [name]="c.icon" size="sm" />
              <span class="lbl">{{ c.label }}</span>
              <span class="grp">{{ c.group }}</span>
            </li>
          } @empty {
            <li class="none">Aucun résultat.</li>
          }
        </ul>
        <p class="foot"><kbd>↑</kbd><kbd>↓</kbd> naviguer <kbd>Entrée</kbd> ouvrir <kbd>Ctrl</kbd>+<kbd>K</kbd> fermer</p>
      </div>
    }
  `,
  styles: `
    .scrim { position: fixed; inset: 0; z-index: 90; background: var(--overlay); animation: fade .15s both; }
    .box { position: fixed; z-index: 91; left: 50%; top: 12vh; transform: translateX(-50%); width: min(640px, calc(100vw - 24px)); border-radius: 18px; background: var(--surface); border: 1px solid var(--border); box-shadow: var(--shadow-3); overflow: hidden; animation: rise .2s var(--ease) both; }
    .field { display: flex; align-items: center; gap: 10px; padding: 0 16px; border-bottom: 1px solid var(--border); color: var(--muted); }
    .in { flex: 1; min-height: 56px; border: 0; background: transparent; font-size: 1.05rem; color: var(--text); outline: none; }
    kbd { padding: 2px 7px; border-radius: 6px; border: 1px solid var(--border); background: var(--surface-2); font-size: .75rem; color: var(--muted); font-family: inherit; }
    .list { list-style: none; margin: 0; padding: 6px; max-height: min(52vh, 420px); overflow-y: auto; }
    li[role='option'] { display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 0 12px; border-radius: 10px; cursor: pointer; }
    li.on { background: var(--tint); color: var(--link); }
    .lbl { flex: 1; font-weight: 600; }
    .grp { color: var(--muted); font-size: .82rem; }
    .none { padding: 16px; color: var(--muted); }
    .foot { margin: 0; padding: 10px 16px; border-top: 1px solid var(--border); color: var(--muted); font-size: .8rem; display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
  `,
})
export class CommandPaletteComponent {
  protected readonly palette = inject(PaletteService);
  private readonly router = inject(Router);
  private readonly nav = inject(NavState);
  private readonly users = inject(UserApi);
  private readonly mesPatients = inject(MesPatientsApi);
  private readonly input = viewChild<ElementRef<HTMLInputElement>>('input');

  protected readonly query = signal('');
  protected readonly active = signal(0);
  private returnFocus: HTMLElement | null = null;

  private readonly area = computed<Area | null>(() => {
    const url = this.nav.url();
    return AREAS.find((a) => url === `/${a.area}` || url.startsWith(`/${a.area}/`) || url.startsWith(`/${a.area}?`))?.area ?? null;
  });

  /** Pages de la zone courante, ou les trois espaces hors zone. */
  private readonly pages = computed<Command[]>(() => {
    const area = this.area();
    if (!area) return AREAS.map((a) => ({ id: `area-${a.area}`, label: a.label, group: 'Espaces', icon: 'grid', link: [`/${a.area}`] }));
    return AREA_MODULES[area].flatMap((m) =>
      m.items.map((i) => ({ id: `${area}-${i.path}`, label: i.label, group: m.label, icon: i.icon, link: [i.path] })),
    );
  });

  /** Comptes correspondant à la saisie (numéro ou nom) : ses patients pour un médecin, tous pour l'administration. */
  private readonly lookup$ = new Subject<string>();
  private readonly found = toSignal(
    this.lookup$.pipe(
      debounceTime(250),
      distinctUntilChanged(),
      switchMap((q) => {
        const area = this.area();
        const numero = /^\d+$/.test(q);
        if ((q.length < 2 && !numero) || (area !== 'admin' && area !== 'medecin')) return of<User[]>([]);
        if (area === 'medecin') {
          return this.mesPatients.list().pipe(
            map((l) => l.filter((u) => (numero ? String(u.id) === q : normalize(`${u.prenom} ${u.nom} ${u.prenom}`).includes(normalize(q))))),
            catchError(() => of<User[]>([])),
          );
        }
        return (numero ? this.users.getFull(Number(q)).pipe(switchMap((u) => of([u]))) : this.users.search(q)).pipe(catchError(() => of<User[]>([])));
      }),
    ),
    { initialValue: [] as User[] },
  );

  private readonly patientCommands = computed<Command[]>(() => {
    const area = this.area();
    if (area === 'admin') {
      return this.found().map((u) => (
        { id: `user-${u.id}`, label: `Fiche de ${u.prenom} ${u.nom} (n° ${u.id})`, group: 'Utilisateur', icon: 'user', link: ['/admin/utilisateurs', String(u.id)] }
      ));
    }
    if (area !== 'medecin') return [];
    return this.found().flatMap((p): Command[] => {
      const who = `${p.prenom} ${p.nom} (n° ${p.id})`;
      const query = { patient: String(p.id) };
      return [
        { id: `dossier-${p.id}`, label: `Dossier de ${who}`, group: 'Patient', icon: 'activity', link: ['/medecin/dossier', String(p.id)] },
        { id: `sante-${p.id}`, label: `Santé quotidienne de ${who}`, group: 'Patient', icon: 'heart', link: ['/medecin/sante'], query },
        { id: `analyses-${p.id}`, label: `Analyses de ${who}`, group: 'Patient', icon: 'flask', link: ['/medecin/patients', String(p.id)] },
        { id: `rdv-${p.id}`, label: `Rendez-vous de ${who}`, group: 'Patient', icon: 'calendar', link: ['/medecin/rendez-vous'], query },
      ];
    });
  });

  protected readonly results = computed<Command[]>(() => {
    const tokens = normalize(this.query()).split(/\s+/).filter(Boolean);
    const pages = this.pages().filter((c) => {
      const hay = normalize(`${c.label} ${c.group} ${c.keywords ?? ''}`);
      return tokens.every((t) => hay.includes(t));
    });
    return [...this.patientCommands(), ...pages].slice(0, 30);
  });
  protected readonly activeId = computed(() => (this.results().length ? `cp-${this.active()}` : null));

  constructor() {
    effect(() => {
      if (this.palette.open()) {
        this.returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        this.query.set('');
        this.active.set(0);
        queueMicrotask(() => this.input()?.nativeElement.focus());
      }
    });
  }

  protected onGlobalKey(e: KeyboardEvent): void {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      this.palette.toggle();
      if (!this.palette.open()) this.restoreFocus();
    } else if (e.key === 'Escape' && this.palette.open()) {
      this.close();
    }
  }

  protected onInput(value: string): void {
    this.query.set(value);
    this.active.set(0);
    this.lookup$.next(value.trim());
  }

  protected onKey(e: KeyboardEvent): void {
    const n = this.results().length;
    if (e.key === 'ArrowDown') { e.preventDefault(); this.active.update((i) => (n ? (i + 1) % n : 0)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); this.active.update((i) => (n ? (i - 1 + n) % n : 0)); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      const c = this.results()[this.active()];
      if (c) this.run(c);
    }
  }

  protected run(c: Command): void {
    this.close(false);
    this.router.navigate(c.link, c.query ? { queryParams: c.query } : undefined);
  }

  protected close(restore = true): void {
    this.palette.close();
    if (restore) this.restoreFocus();
  }

  private restoreFocus(): void {
    queueMicrotask(() => this.returnFocus?.focus());
  }
}
