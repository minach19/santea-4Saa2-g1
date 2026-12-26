import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

export interface TabItem {
  id: string;
  label: string;
  /** Compteur affiché dans l'onglet. */
  count?: number;
}

/** Onglets accessibles (tablist, flèches gauche/droite, Début/Fin). Le panneau est fourni par la page via role="tabpanel". */
@Component({
  selector: 'app-tabs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tabs" role="tablist" [attr.aria-label]="label()" (keydown)="onKey($event)">
      @for (t of tabs(); track t.id) {
        <button type="button" role="tab" class="tab" [id]="'tab-' + t.id" [attr.aria-selected]="selected() === t.id"
                [attr.aria-controls]="'panel-' + t.id" [tabindex]="selected() === t.id ? 0 : -1" (click)="selected.set(t.id)">
          {{ t.label }}
          @if (t.count !== undefined) { <span class="count num">{{ t.count }}</span> }
        </button>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .tabs { display: flex; gap: 4px; overflow-x: auto; border-bottom: 1px solid var(--border); }
    .tab { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 16px; border: 0; border-bottom: 3px solid transparent; background: transparent; color: var(--muted); font-weight: 600; white-space: nowrap; }
    .tab:hover { color: var(--text); }
    .tab[aria-selected='true'] { color: var(--link); border-bottom-color: var(--primary); }
    .count { padding: 0 8px; border-radius: 999px; background: var(--surface-2); color: var(--text); font-size: .78rem; }
  `,
})
export class TabsComponent {
  readonly tabs = input.required<TabItem[]>();
  readonly label = input('Sections');
  readonly selected = model.required<string>();

  protected onKey(e: KeyboardEvent): void {
    const ids = this.tabs().map((t) => t.id);
    const i = ids.indexOf(this.selected());
    const next = e.key === 'ArrowRight' ? (i + 1) % ids.length : e.key === 'ArrowLeft' ? (i - 1 + ids.length) % ids.length
      : e.key === 'Home' ? 0 : e.key === 'End' ? ids.length - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    this.selected.set(ids[next]);
    (e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role=tab]')[next]?.focus();
  }
}
