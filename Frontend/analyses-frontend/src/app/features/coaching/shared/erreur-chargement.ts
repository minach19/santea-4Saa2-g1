import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CoachingError } from '../coaching-error';
import { adresseProgrammes } from './adresse-programmes';

/** Bloc affiché quand une page ne peut pas charger ses données. */
@Component({
  selector: 'app-erreur-chargement',
  imports: [RouterLink],
  template: `
    <section class="card etat" role="alert">
      <h2>{{ erreur().titre }}</h2>
      <p>{{ erreur().message }}</p>
      <div class="actions">
        @if (erreur().type !== 'introuvable') {
          <button type="button" class="bouton bouton-principal" (click)="reessayer.emit()">
            Réessayer
          </button>
        }
        @if (retour()) {
          <a class="bouton" [routerLink]="base">Retour aux programmes</a>
        }
      </div>
    </section>
  `,
})
export class ErreurChargement {
  readonly erreur = input.required<CoachingError>();
  readonly base = adresseProgrammes();
  readonly retour = input(true);
  readonly reessayer = output<void>();
}
