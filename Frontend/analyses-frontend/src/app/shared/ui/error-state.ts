import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ApiError } from '../../core/http/api-error';
import { IconComponent } from './icon';

/** État d'erreur avec bouton Réessayer. */
@Component({
  selector: 'app-error-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div class="state rise" role="alert">
      <svg class="art" viewBox="0 0 140 110" aria-hidden="true">
        <ellipse cx="70" cy="102" rx="44" ry="5" fill="var(--surface-2)" />
        <circle cx="70" cy="52" r="38" fill="var(--danger-bg)" stroke="var(--danger)" stroke-width="4" />
        @if (error()?.status === 0) {
          <path d="M44 46a36 36 0 0 1 52 0M53 57a22 22 0 0 1 34 0" fill="none" stroke="var(--danger-text)" stroke-width="5" stroke-linecap="round" />
          <circle cx="70" cy="70" r="4" fill="var(--danger-text)" />
          <path d="M44 84L96 22" stroke="var(--danger-text)" stroke-width="5" stroke-linecap="round" />
        } @else {
          <path d="M70 32v26" stroke="var(--danger-text)" stroke-width="7" stroke-linecap="round" />
          <circle cx="70" cy="74" r="4.5" fill="var(--danger-text)" />
        }
      </svg>
      <h3>{{ error()?.status === 0 ? 'Vous semblez hors ligne' : title() }}</h3>
      <p>{{ error()?.detail ?? 'Une erreur est survenue.' }}</p>
      <div class="row">
        <button type="button" class="btn btn-primary" (click)="retry.emit()"><app-icon name="refresh" size="sm" /> Réessayer</button>
      </div>
    </div>
  `,
})
export class ErrorStateComponent {
  readonly error = input<ApiError | null>(null);
  readonly title = input('Impossible de charger les données');
  readonly retry = output<void>();
}
