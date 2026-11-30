import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Area, AREA_MODULES } from '../core/nav/areas';
import { NavState } from '../core/nav/nav-state';
import { IconComponent } from '../shared/ui/icon';

/** Sélecteur de module (Analyses, Rendez-vous…) d'une zone. Masqué tant que la zone n'a qu'un module. */
@Component({
  selector: 'app-module-switcher',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent],
  host: { '(document:keydown.escape)': 'open.set(false)' },
  template: `
    @if (modules().length > 1 && current(); as cur) {
      <div class="wrap">
        <button type="button" class="trigger" aria-haspopup="menu" [attr.aria-expanded]="open()" (click)="open.set(!open())">
          <span class="ico" [style.--acc]="cur.accent"><app-icon [name]="cur.icon" size="sm" /></span>
          <span class="lbl">{{ cur.label }}</span>
          <app-icon name="chevron-down" size="sm" />
        </button>
        @if (open()) {
          <button type="button" class="scrim" aria-label="Fermer le menu des modules" (click)="open.set(false)"></button>
          <ul class="menu" role="menu" aria-label="Modules">
            @for (m of modules(); track m.id) {
              @if (m.id !== 'accueil') {
              <li role="none">
                <a role="menuitem" [routerLink]="m.items[0].path" [class.on]="m.id === cur.id" (click)="open.set(false)">
                  <span class="ico" [style.--acc]="m.accent"><app-icon [name]="m.icon" size="sm" /></span>
                  {{ m.label }}
                </a>
              </li>
              }
            }
          </ul>
        }
      </div>
    }
  `,
  styles: `
    :host { display: inline-block; }
    .wrap { position: relative; }
    .trigger { display: inline-flex; align-items: center; gap: 8px; min-height: 40px; padding: 0 12px 0 6px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); box-shadow: var(--shadow-1); font-weight: 600; }
    .trigger:hover { background: var(--surface-2); }
    .ico { display: inline-grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; color: var(--acc); background: color-mix(in srgb, var(--acc) 16%, transparent); }
    .scrim { position: fixed; inset: 0; z-index: 59; background: transparent; border: 0; cursor: default; }
    .menu { position: absolute; left: 0; top: calc(100% + 8px); z-index: 60; min-width: 220px; margin: 0; padding: 6px; list-style: none; border-radius: 14px; background: var(--surface); border: 1px solid var(--border); box-shadow: var(--shadow-3); }
    .menu a { display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 0 10px; border-radius: 10px; color: var(--text); text-decoration: none; font-weight: 550; }
    .menu a:hover { background: var(--surface-2); }
    .menu a.on { background: var(--tint); color: var(--link); }
    @media (max-width: 560px) { .lbl { display: none; } .trigger { padding-right: 8px; } }
  `,
})
export class ModuleSwitcherComponent {
  readonly area = input.required<Area>();
  protected readonly open = signal(false);
  protected readonly modules = computed(() => AREA_MODULES[this.area()]);
  protected readonly current = computed(() => this.nav.currentModule(this.area()));
  private readonly nav = inject(NavState);
}
