import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';

@Component({
  selector: 'app-patient-not-found',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, EmptyStateComponent],
  template: `
    <div class="pt-page">
      <app-empty-state art="search" title="Oups, cette page n’existe pas"
        message="Le lien est peut-être ancien ou incomplet. Revenons à votre espace.">
        <a class="btn btn-primary" routerLink="/patient">Retour à l’accueil</a>
      </app-empty-state>
    </div>
  `,
})
export class PatientNotFoundPage {}
