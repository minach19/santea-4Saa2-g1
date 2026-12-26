import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmptyStateComponent } from '../../shared/ui/empty-state';

@Component({
  selector: 'app-not-found',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, EmptyStateComponent],
  template: `
    <div class="page">
      <app-empty-state art="search" title="Page introuvable" message="Cette page n'existe pas ou a été déplacée.">
        <a class="btn btn-primary" routerLink="/">Retour à l’accueil</a>
      </app-empty-state>
    </div>
  `,
})
export class NotFoundPage {}
