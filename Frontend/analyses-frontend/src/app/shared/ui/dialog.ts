import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FocusTrapDirective } from './focus-trap.directive';

let uid = 0;

/** Dialogue modal générique (utiliser dans un @if pour l'ouvrir/fermer). */
@Component({
  selector: 'app-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FocusTrapDirective],
  template: `
    <div class="overlay" (click)="closed.emit()">
      <div class="dialog" role="dialog" aria-modal="true" [attr.aria-labelledby]="id"
           appFocusTrap (escape)="closed.emit()" (click)="$event.stopPropagation()">
        <ng-content select="[art]" />
        <h2 [id]="id">{{ title() }}</h2>
        <div class="body"><ng-content /></div>
        <div class="actions"><ng-content select="[actions]" /></div>
      </div>
    </div>
  `,
  styles: `
    .overlay { position: fixed; inset: 0; z-index: 70; display: grid; place-items: center; padding: 16px; background: var(--overlay); backdrop-filter: blur(3px); animation: fade .2s both; }
    .dialog { width: min(460px, 100%); background: var(--surface); border: 1px solid var(--border); border-radius: 16px; box-shadow: var(--shadow-3); padding: 24px; animation: pop .25s var(--ease) both; outline: none; }
    h2 { margin-bottom: 8px; }
    .body { color: var(--muted); }
    .body :where(strong) { color: var(--text); }
    .actions { display: flex; gap: 8px; justify-content: flex-end; margin-top: 24px; flex-wrap: wrap; }
    @keyframes pop { from { opacity: 0; transform: translateY(8px) scale(.97); } to { opacity: 1; transform: none; } }
  `,
})
export class DialogComponent {
  readonly title = input.required<string>();
  readonly closed = output<void>();
  protected readonly id = `dlg-${++uid}`;
}
