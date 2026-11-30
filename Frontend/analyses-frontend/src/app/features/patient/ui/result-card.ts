import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ResultatAnalyse } from '../../../core/api/models';
import { formatDateFr } from '../../../core/util/dates';

/** Carte d'un résultat : analyse, valeur + unité, date. Mène au détail. */
@Component({
  selector: 'app-pt-result-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DecimalPipe],
  host: { style: 'display:block' },
  template: `
    <a class="pt-card pt-link-card" [routerLink]="['/patient/resultats', result().id]">
      <span class="name">{{ result().analyse.nom }}</span>
      <span class="pt-value"><strong>{{ result().valeur | number: '1.0-2' }}</strong><span>{{ result().analyse.unite }}</span></span>
      <span class="date">{{ date() }}</span>
    </a>
  `,
})
export class ResultCardComponent {
  readonly result = input.required<ResultatAnalyse>();
  protected date(): string { return formatDateFr(this.result().dateResultat); }
}
