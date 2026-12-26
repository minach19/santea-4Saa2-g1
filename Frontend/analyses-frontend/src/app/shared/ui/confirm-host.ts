import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ConfirmService } from '../../core/ui/confirm.service';
import { DialogComponent } from './dialog';

/** Affiche la boîte de confirmation pilotée par ConfirmService (à placer une fois dans l'App). */
@Component({
  selector: 'app-confirm-host',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialogComponent],
  template: `
    @if (confirm.current(); as c) {
      <app-dialog [title]="c.title" (closed)="confirm.answer(false)">
        <p>{{ c.message }}</p>
        <ng-container ngProjectAs="[actions]">
          <button type="button" class="btn btn-ghost" (click)="confirm.answer(false)">Annuler</button>
          <button type="button" class="btn" [class.btn-danger]="c.danger" [class.btn-primary]="!c.danger"
                  data-autofocus (click)="confirm.answer(true)">{{ c.confirmLabel ?? 'Confirmer' }}</button>
        </ng-container>
      </app-dialog>
    }
  `,
})
export class ConfirmHostComponent {
  protected readonly confirm = inject(ConfirmService);
}
