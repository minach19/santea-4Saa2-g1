import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { JourneeSante } from '../../../core/api/sante.models';
import { formatDateFr } from '../../../core/util/dates';
import { IconComponent } from '../../../shared/ui/icon';

/** Liste des journées de santé (de la plus récente à la plus ancienne), en lecture seule ou avec modification et suppression. */
@Component({
  selector: 'app-sante-history',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, IconComponent],
  template: `
    <div class="list stagger">
      @for (j of journees(); track j.id; let i = $index) {
        <article class="card entry" [style.--i]="i" [attr.aria-label]="'Journée du ' + fmt(j.date)">
          <header>
            <h3 class="num">{{ fmt(j.date) }}</h3>
            @if (editable()) {
              <div class="act">
                <button type="button" class="btn btn-ghost btn-sm" (click)="edit.emit(j)"><app-icon name="edit" size="sm" /> Modifier</button>
                <button type="button" class="btn-icon danger" [attr.aria-label]="'Supprimer la journée du ' + fmt(j.date)" (click)="remove.emit(j)"><app-icon name="trash" size="sm" /></button>
              </div>
            }
          </header>
          <dl class="metrics">
            @if (j.poids !== null) { <div><dt>Poids</dt><dd class="num">{{ j.poids | number: '1.0-1' }} kg</dd></div> }
            @if (j.imc !== null) { <div><dt>IMC</dt><dd class="num">{{ j.imc | number: '1.0-1' }}</dd></div> }
            @if (j.tensionSystolique !== null || j.tensionDiastolique !== null) {
              <div><dt>Tension</dt><dd class="num">{{ j.tensionSystolique ?? '—' }}/{{ j.tensionDiastolique ?? '—' }} mmHg</dd></div>
            }
            @if (j.eauBue !== null) { <div><dt>Eau bue</dt><dd class="num">{{ j.eauBue | number: '1.0-0' }}</dd></div> }
            @if (j.calories !== null) { <div><dt>Calories</dt><dd class="num">{{ j.calories | number: '1.0-0' }} kcal</dd></div> }
            @if (j.sommeil) { <div><dt>Sommeil</dt><dd>{{ j.sommeil }}</dd></div> }
            @if (j.activitePhysique) { <div><dt>Activité</dt><dd>{{ j.activitePhysique }}</dd></div> }
            @if (j.stress) { <div><dt>Stress</dt><dd>{{ j.stress }}</dd></div> }
            @if (j.humeur) { <div><dt>Humeur</dt><dd>{{ j.humeur }}</dd></div> }
            @if (j.alimentation) { <div class="wide"><dt>Alimentation</dt><dd>{{ j.alimentation }}</dd></div> }
          </dl>
          @if (j.symptomesQuotidiens?.length) {
            <ul class="sym" aria-label="Symptômes">
              @for (sq of j.symptomesQuotidiens; track sq.id) {
                <li>{{ sq.symptome.nomSymptome }}@if (sq.intensite) { · {{ sq.intensite }} }</li>
              }
            </ul>
          }
        </article>
      }
    </div>
  `,
  styles: `
    :host { --acc: var(--mod-sante); display: block; }
    .list { display: grid; gap: var(--s2); }
    header { display: flex; align-items: center; justify-content: space-between; gap: var(--s1); margin-bottom: var(--s1); }
    h3 { font-size: 1.1rem; }
    .act { display: flex; align-items: center; gap: 6px; }
    .metrics { display: grid; gap: var(--s1) var(--s3); grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); margin: 0; }
    .metrics dt { color: var(--muted); font-size: .82rem; font-weight: 600; }
    .metrics dd { margin: 2px 0 0; font-weight: 600; overflow-wrap: anywhere; }
    .wide { grid-column: 1 / -1; }
    .sym { display: flex; flex-wrap: wrap; gap: 8px; margin: var(--s2) 0 0; padding: 0; list-style: none; }
    .sym li { padding: 3px 12px; border-radius: 999px; background: var(--success-bg); color: var(--success-text); font-weight: 600; font-size: .88rem; }
  `,
})
export class SanteHistoryComponent {
  readonly journees = input.required<JourneeSante[]>();
  readonly editable = input(false);
  readonly edit = output<JourneeSante>();
  readonly remove = output<JourneeSante>();
  protected readonly fmt = formatDateFr;
}
