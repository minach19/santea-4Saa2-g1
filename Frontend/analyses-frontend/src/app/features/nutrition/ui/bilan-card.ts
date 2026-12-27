import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, inject, input, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BilanNutritionnel, NutritionApi } from '../../../core/api/nutrition.api';
import { formatDateFr } from '../../../core/util/dates';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';
import { SectionState } from '../../dossier/data/section-state';

const STATUTS: Readonly<Record<BilanNutritionnel['statut'], { label: string; tone: string }>> = {
  INSUFFISANT: { label: 'Pas assez de jours', tone: 'plain' },
  BONNE_VOIE: { label: 'En bonne voie', tone: 'success' },
  A_AJUSTER: { label: 'À ajuster', tone: 'warning' },
  ALERTE: { label: 'À vérifier vite', tone: 'danger' },
};

/** Bilan intelligent : besoin réel estimé, suivi du plan et poids prévu, avec les raisons. */
@Component({
  selector: 'app-bilan-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, ErrorStateComponent, IconComponent, RouterLink],
  template: `
    <section class="card" aria-labelledby="bn-t">
      <header>
        <h2 id="bn-t"><app-icon name="target" /> Mon bilan intelligent</h2>
        @if (data.data(); as b) { <span [class]="'badge ' + statuts[b.statut].tone">{{ statuts[b.statut].label }}</span> }
      </header>
      @switch (data.status()) {
        @case ('error') { <app-error-state [error]="data.error()" title="Bilan indisponible" (retry)="load()" /> }
        @case ('ready') {
          @if (data.data(); as b) {
            @if (b.statut === 'INSUFFISANT') {
              <p class="muted">Pour calculer votre bilan, notez vos calories pendant {{ b.joursCaloriesRequis }} jours (vous en avez {{ b.joursCalories }}) et pesez-vous {{ b.peseesRequises }} fois sur au moins {{ b.joursEntrePesees }} jours (vous avez {{ b.pesees }} pesées).</p>
            } @else {
              <dl>
                <div><dt>Vous mangez</dt><dd>{{ b.apportMoyen | number: '1.0-0' }} <small>kcal / jour</small></dd></div>
                <div><dt>Votre plan prévoit</dt><dd>@if (b.planCalories) { {{ b.planCalories | number: '1.0-0' }} <small>kcal / jour</small> } @else { — }</dd></div>
                <div><dt>Votre corps dépense environ</dt><dd>@if (b.besoinEstime) { {{ b.besoinEstime | number: '1.0-0' }} <small>kcal / jour</small> } @else { — }</dd></div>
                <div><dt>Poids prévu le {{ date(b.datePrevue!) }}</dt><dd>{{ b.poidsPrevu | number: '1.0-1' }} <small>kg, si rien ne change</small></dd></div>
              </dl>
              @if (b.constats.length) {
                <ul>
                  @for (c of b.constats; track c.code) {
                    <li [class]="statuts[c.niveau].tone"><app-icon [name]="c.niveau === 'BONNE_VOIE' ? 'check' : 'alert'" size="sm" /><span><strong>{{ c.titre }}</strong><span class="muted">{{ c.detail }}</span></span></li>
                  }
                </ul>
              }
              @if (b.conseil) { <p class="conseil">{{ b.conseil }}</p> }
              @if (!b.planTitre) { <p class="muted">Vous n’avez pas de plan actif : le bilan se base seulement sur vos saisies.</p> }
              @else if (!b.planCalories) { <p class="muted">Les calories de certains repas manquent dans votre plan : la comparaison n’est pas possible.</p> }
              @if (b.statut !== 'BONNE_VOIE') { <a class="btn btn-primary" routerLink="/patient/rendez-vous/nutrition"><app-icon name="calendar" size="sm" /> Voir un nutritionniste</a> }
            }
            <p class="muted note">Estimation faite à partir de ce que vous notez sur 28 jours. Elle ne remplace pas l’avis d’un professionnel.</p>
          }
        }
        @default { <div class="skeleton" style="height:140px" aria-busy="true" aria-label="Chargement"></div> }
      }
    </section>
  `,
  styles: `
    :host { display: block; }
    section { display: grid; gap: var(--s2); margin-bottom: var(--s3); }
    header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
    h2 { display: flex; align-items: center; gap: 10px; margin: 0; font-size: 1.15rem; }
    h2 app-icon { color: var(--mod-nutrition); }
    p { margin: 0; }
    dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; margin: 0; }
    dl > div { padding: 12px 14px; border-radius: 14px; background: var(--surface-2); }
    dt { color: var(--muted); font-size: .84rem; }
    dd { margin: 4px 0 0; font-size: 1.5rem; font-weight: 750; }
    dd small { font-size: .8rem; font-weight: 500; color: var(--muted); }
    ul { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
    li { display: flex; align-items: flex-start; gap: 12px; padding: 12px 14px; border: 1px solid var(--border); border-radius: 14px; }
    li > span { display: grid; gap: 2px; }
    li app-icon { margin-top: 3px; }
    li.success app-icon { color: var(--success-text); } li.warning app-icon { color: var(--warning-text); } li.danger app-icon { color: var(--danger-text); }
    .conseil { font-weight: 600; }
    .btn { justify-self: start; }
    .note { font-size: .84rem; }
  `,
})
export class BilanCardComponent {
  private readonly api = inject(NutritionApi);

  readonly patientId = input.required<number>();
  protected readonly data = new SectionState<BilanNutritionnel>();
  protected readonly statuts = STATUTS;
  protected readonly date = formatDateFr;

  constructor() {
    effect(() => {
      this.patientId();
      untracked(() => this.load());
    });
  }

  protected load(): void { this.data.load(this.api.bilan(this.patientId())); }
}
