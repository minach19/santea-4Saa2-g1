import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { JourneeSante } from '../../../core/api/sante.models';
import { formatDateFr } from '../../../core/util/dates';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';

const PAGE = 14;

@Component({
  selector: 'app-nutrition-journal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, EmptyStateComponent],
  template: `
    @if (rows().length === 0) {
      <app-empty-state art="chart" title="Aucune journée enregistrée" message="Le journal d’alimentation apparaîtra dès la première journée saisie." />
    } @else {
      <div class="table-wrap">
        <table class="table num">
          <caption class="sr-only">Journal d’alimentation</caption>
          <thead>
            <tr><th scope="col">Date</th><th scope="col">Calories</th><th scope="col">Eau bue</th><th scope="col">Poids</th><th scope="col">Alimentation</th></tr>
          </thead>
          <tbody>
            @for (j of visible(); track j.id) {
              <tr>
                <td>{{ fmt(j.date) }}</td>
                <td>@if (j.calories !== null) { {{ j.calories | number: '1.0-0' }} kcal } @else { <span class="muted">—</span> }</td>
                <td>@if (j.eauBue !== null) { {{ j.eauBue | number: '1.0-0' }} } @else { <span class="muted">—</span> }</td>
                <td>@if (j.poids !== null) { {{ j.poids | number: '1.0-1' }} kg } @else { <span class="muted">—</span> }</td>
                <td class="text">@if (j.alimentation) { {{ j.alimentation }} } @else { <span class="muted">—</span> }</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      @if (rows().length > visible().length) {
        <button type="button" class="btn btn-ghost more" (click)="shown.set(shown() + PAGE)">Afficher plus ({{ rows().length - visible().length }})</button>
      }
    }
  `,
  styles: `
    :host { display: block; }
    .text { max-width: 420px; white-space: normal; }
    .more { margin-top: var(--s2); }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  `,
})
export class NutritionJournalComponent {
  readonly journees = input.required<JourneeSante[]>();

  protected readonly PAGE = PAGE;
  protected readonly fmt = formatDateFr;
  protected readonly shown = signal(PAGE);
  protected readonly rows = computed(() => [...this.journees()].sort((a, b) => b.date.localeCompare(a.date)));
  protected readonly visible = computed(() => this.rows().slice(0, this.shown()));
}
