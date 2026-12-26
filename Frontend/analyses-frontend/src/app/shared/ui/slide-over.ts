import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FocusTrapDirective } from './focus-trap.directive';
import { IconComponent } from './icon';

let uid = 0;

/** Panneau latéral pour les formulaires (utiliser dans un @if). */
@Component({
  selector: 'app-slide-over',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FocusTrapDirective, IconComponent],
  template: `
    <div class="overlay" (click)="closed.emit()">
      <aside class="panel" role="dialog" aria-modal="true" [attr.aria-labelledby]="id"
             appFocusTrap (escape)="closed.emit()" (click)="$event.stopPropagation()">
        <header>
          <div>
            <h2 [id]="id">{{ title() }}</h2>
            @if (subtitle()) { <p class="muted">{{ subtitle() }}</p> }
          </div>
          <button type="button" class="btn-icon" aria-label="Fermer le panneau" (click)="closed.emit()"><app-icon name="x" /></button>
        </header>
        <div class="body"><ng-content /></div>
      </aside>
    </div>
  `,
  styles: `
    .overlay { position: fixed; inset: 0; z-index: 60; display: flex; justify-content: flex-end; background: var(--overlay); backdrop-filter: blur(3px); animation: fade .2s both; }
    .panel { width: min(480px, 100%); height: 100%; background: var(--surface); border-left: 1px solid var(--border); box-shadow: var(--shadow-3); display: flex; flex-direction: column; animation: slide .3s var(--ease) both; outline: none; }
    header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; padding: 24px 24px 16px; border-bottom: 1px solid var(--border); background: linear-gradient(180deg, var(--tint), transparent); }
    .body { padding: 24px; overflow-y: auto; flex: 1; }
    @keyframes slide { from { transform: translateX(32px); opacity: 0; } to { transform: none; opacity: 1; } }
  `,
})
export class SlideOverComponent {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly closed = output<void>();
  protected readonly id = `so-${++uid}`;
}
