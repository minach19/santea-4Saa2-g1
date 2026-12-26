import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SuiviApi } from '../../../core/api/suivi.api';
import { formatDateFr } from '../../../core/util/dates';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { SectionState } from '../../dossier/data/section-state';
import { NutritionData } from '../data/nutrition-data';
import { ActivityLevel } from '../data/nutrition-utils';

const ACTIVITY: Readonly<Record<ActivityLevel, { label: string; tone: string }>> = {
  recent: { label: 'Cette semaine', tone: 'success' },
  ancien: { label: 'Plus ancien', tone: 'warning' },
  aucun: { label: 'Aucune journée', tone: 'plain' },
};

function normalize(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

@Component({
  selector: 'app-nutrition-patients',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, RouterLink, EmptyStateComponent, ErrorStateComponent, IconComponent, PageHeaderComponent],
  template: `
    <div class="page" style="--acc: var(--mod-nutrition)">
      <app-page-header title="Patients" subtitle="Les patients de la plateforme et leur suivi nutritionnel."
        [crumbs]="[{ label: 'Nutritionniste', link: '/nutritionniste' }, { label: 'Patients' }]" />

      <form novalidate class="toolbar" role="search" aria-label="Filtrer les patients" (submit)="$event.preventDefault()">
        <div class="field grow">
          <label for="np-q">Rechercher</label>
          <input #q id="np-q" class="input" type="search" placeholder="Nom, prénom ou numéro" [value]="query()" (input)="query.set(q.value)" />
        </div>
        @if (mine.status() === 'ready') {
          <div class="seg" role="group" aria-label="Patients affichés">
            <button type="button" [attr.aria-pressed]="onlyMine()" (click)="choice.set('mine')">Mes patients <span class="num">{{ mineIds().size }}</span></button>
            <button type="button" [attr.aria-pressed]="!onlyMine()" (click)="choice.set('all')">Tous <span class="num">{{ data.patients().length }}</span></button>
          </div>
        }
      </form>

      @switch (data.status()) {
        @case ('error') { <app-error-state [error]="data.error()" title="Impossible de charger les patients" (retry)="data.load(true)" /> }
        @case ('ready') {
          @if (rows().length === 0) {
            <app-empty-state art="search" [title]="query() ? 'Aucun patient ne correspond' : 'Aucun patient'"
              [message]="query() ? 'Modifiez la recherche.' : onlyMine() ? 'L’administration vous associe vos patients.' : 'Les patients apparaîtront ici.'" />
          } @else {
            <div class="table-wrap">
              <table class="table num">
                <caption class="sr-only">Patients et suivi nutritionnel</caption>
                <thead>
                  <tr>
                    <th scope="col">Patient</th><th scope="col">Dernier suivi</th><th scope="col">Calories (30 j)</th>
                    <th scope="col">Eau (30 j)</th><th scope="col">Poids</th><th scope="col">IMC</th><th scope="col"><span class="sr-only">Ouvrir</span></th>
                  </tr>
                </thead>
                <tbody>
                  @for (r of rows(); track r.patient.id) {
                    <tr>
                      <td>
                        <a class="who" [routerLink]="['/nutritionniste/patients', r.patient.id]">
                          <span class="avatar" aria-hidden="true">{{ r.patient.prenom.charAt(0) }}{{ r.patient.nom.charAt(0) }}</span>
                          <span><strong>{{ r.patient.prenom }} {{ r.patient.nom }}</strong><small class="muted">n° {{ r.patient.id }}</small></span>
                        </a>
                      </td>
                      <td>
                        <span class="badge" [class]="'badge ' + level(r.activity).tone">{{ level(r.activity).label }}</span>
                        @if (r.summary.lastDate) { <small class="muted block">{{ fmt(r.summary.lastDate) }}</small> }
                      </td>
                      <td>@if (r.summary.avgCalories !== null) { {{ r.summary.avgCalories | number: '1.0-0' }} kcal } @else { <span class="muted">—</span> }</td>
                      <td>@if (r.summary.avgEau !== null) { {{ r.summary.avgEau | number: '1.0-1' }} } @else { <span class="muted">—</span> }</td>
                      <td>@if (r.summary.lastPoids !== null) { {{ r.summary.lastPoids | number: '1.0-1' }} kg } @else { <span class="muted">—</span> }</td>
                      <td>@if (r.summary.lastImc !== null) { {{ r.summary.lastImc | number: '1.0-1' }} } @else { <span class="muted">—</span> }</td>
                      <td><a class="btn btn-ghost btn-sm" [routerLink]="['/nutritionniste/patients', r.patient.id]" [attr.aria-label]="'Ouvrir le suivi de ' + r.patient.prenom + ' ' + r.patient.nom">Ouvrir <app-icon name="chevron-right" size="sm" /></a></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            @if (data.unavailable()) {
              <p class="banner info" role="status" style="margin-top:var(--s2)"><app-icon name="info" size="sm" /> <span>Le suivi de {{ data.unavailable() }} patient(s) est momentanément indisponible.</span></p>
            }
          }
        }
        @default { <div class="card" aria-busy="true" aria-label="Chargement"><div class="skeleton" style="height:240px"></div></div> }
      }
    </div>
  `,
  styles: `
    .seg { display: flex; gap: 4px; height: 42px; padding: 3px; border: 1px solid var(--border); border-radius: 14px; background: var(--surface-2); }
    .seg button { display: inline-flex; align-items: center; gap: 8px; padding: 0 14px; border: 0; border-radius: 10px; background: transparent; color: var(--muted); font: inherit; font-weight: 600; white-space: nowrap; cursor: pointer; }
    .seg button[aria-pressed='true'] { background: var(--surface); color: var(--text); box-shadow: var(--shadow-1); }
    .who { display: flex; align-items: center; gap: var(--s1); text-decoration: none; color: inherit; }
    .who small { display: block; }
    .block { display: block; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  `,
})
export class NutritionPatientsPage {
  protected readonly data = inject(NutritionData);
  private readonly suivi = inject(SuiviApi);
  /** Patients attitrés du nutritionniste connecté ; si ce service manque, la liste complète reste affichée. */
  protected readonly mine = new SectionState<{ id: number }[]>();
  protected readonly mineIds = computed(() => new Set((this.mine.data() ?? []).map((p) => p.id)));
  protected readonly choice = signal<'mine' | 'all' | null>(null);
  protected readonly onlyMine = computed(() => this.mine.status() === 'ready' && (this.choice() ?? (this.mineIds().size ? 'mine' : 'all')) === 'mine');
  protected readonly query = signal('');
  protected readonly fmt = formatDateFr;
  protected readonly level = (a: ActivityLevel) => ACTIVITY[a];

  protected readonly rows = computed(() => {
    const q = normalize(this.query().trim());
    return this.data.rows().filter(
      (r) => (!this.onlyMine() || this.mineIds().has(r.patient.id)) && (!q || normalize(`${r.patient.prenom} ${r.patient.nom} ${r.patient.id}`).includes(q)),
    );
  });

  constructor() {
    this.data.load();
    this.mine.load(this.suivi.mesPatients());
  }
}
