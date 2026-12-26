import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ResultatAnalyse } from '../../../core/api/models';
import { formatDateFr } from '../../../core/util/dates';

/** Alternative accessible au graphique : les mêmes données sous forme de tableau. */
@Component({
  selector: 'app-pt-data-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe],
  template: `
    <div class="pt-table-wrap">
      <table class="pt-table">
        <caption>{{ caption() }}</caption>
        <thead><tr><th scope="col">Date</th><th scope="col">Valeur</th><th scope="col">Commentaire</th></tr></thead>
        <tbody>
          @for (r of rows(); track r.id) {
            <tr>
              <td>{{ date(r) }}</td>
              <td>{{ r.valeur | number: '1.0-2' }} {{ r.analyse.unite }}</td>
              <td>{{ r.commentaire || '—' }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class DataTableComponent {
  /** Triées de la plus récente à la plus ancienne. */
  readonly rows = input.required<ResultatAnalyse[]>();
  readonly caption = input('Valeurs du graphique');
  protected date(r: ResultatAnalyse): string { return formatDateFr(r.dateResultat); }
}
