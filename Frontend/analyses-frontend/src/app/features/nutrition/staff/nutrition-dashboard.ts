import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthSession } from '../../../core/session/auth-session';
import { DonutChartComponent } from '../../../shared/charts/donut-chart';
import { LineChartComponent } from '../../../shared/charts/line-chart';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { StatCardComponent } from '../../../shared/ui/stat-card';
import { NutritionData } from '../data/nutrition-data';

@Component({
  selector: 'app-nutrition-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DecimalPipe, RouterLink, DonutChartComponent, LineChartComponent, EmptyStateComponent, ErrorStateComponent, IconComponent,
    PageHeaderComponent, StatCardComponent,
  ],
  template: `
    <div class="page" style="--acc: var(--mod-nutrition)">
      <app-page-header [title]="'Bonjour, ' + firstName()" subtitle="Le suivi nutritionnel de vos patients en un coup d’œil."
        [crumbs]="[{ label: 'Nutritionniste' }, { label: 'Tableau de bord' }]">
        <a class="btn btn-primary" routerLink="/nutritionniste/patients"><app-icon name="users" size="sm" /> Voir les patients</a>
      </app-page-header>

      @switch (data.status()) {
        @case ('error') { <app-error-state [error]="data.error()" title="Impossible de charger le suivi" (retry)="data.load(true)" /> }
        @case ('ready') {
          <div class="grid cols-4 stagger">
            <app-stat-card label="Patients" [value]="data.patients().length" icon="users" accent="var(--mod-nutrition)"
              [hint]="data.unavailable() ? data.unavailable() + ' suivi(s) indisponible(s)' : ''" />
            <app-stat-card label="Suivis cette semaine" [value]="o().activeRecent" icon="check" accent="var(--mod-sante)" hint="Au moins une journée sur 7 jours" />
            <app-stat-card label="Calories moyennes" [value]="o().summary.avgCalories === null ? '—' : (o().summary.avgCalories | number: '1.0-0') + ' kcal'" icon="leaf"
              accent="var(--mod-nutrition)" hint="Moyenne sur 30 jours" />
            <app-stat-card label="Eau bue (moyenne)" [value]="(o().summary.avgEau | number: '1.0-1') ?? '—'" icon="drop"
              accent="var(--mod-rdv)" hint="Moyenne sur 30 jours" />
          </div>

          <div class="grid cols-main" style="margin-top:var(--s3)">
            <section class="card" aria-labelledby="nd-cal">
              <div class="card-head"><h2 id="nd-cal">Calories moyennes par jour</h2><p>30 derniers jours, tous patients confondus</p></div>
              @if (o().caloriesSeries.length === 0) {
                <app-empty-state art="chart" title="Aucune calorie saisie" message="La courbe apparaîtra dès que des patients renseignent leurs calories." />
              } @else {
                <app-line-chart [points]="o().caloriesSeries" unit="kcal" label="Calories moyennes par jour" [zeroBase]="false" />
              }
            </section>
            <section class="card" aria-labelledby="nd-act">
              <div class="card-head"><h2 id="nd-act">Activité des patients</h2><p>Dernière journée saisie</p></div>
              @if (data.patients().length === 0) {
                <app-empty-state art="search" title="Aucun patient" message="Les patients de la plateforme apparaîtront ici." />
              } @else {
                <app-donut-chart [items]="donut()" />
              }
            </section>
          </div>
        }
        @default {
          <div class="grid cols-4" aria-busy="true" aria-label="Chargement">
            @for (i of [1, 2, 3, 4]; track i) { <div class="card"><div class="skeleton" style="height:84px"></div></div> }
          </div>
        }
      }
    </div>
  `,
})
export class NutritionDashboardPage {
  protected readonly data = inject(NutritionData);
  private readonly session = inject(AuthSession);

  protected readonly firstName = computed(() => this.session.user()?.prenom ?? '');
  protected readonly o = this.data.overall;
  protected readonly donut = computed(() => {
    const rows = this.data.rows();
    return [
      { label: 'Cette semaine', value: rows.filter((r) => r.activity === 'recent').length },
      { label: 'Plus ancien', value: rows.filter((r) => r.activity === 'ancien').length },
      { label: 'Aucune journée', value: rows.filter((r) => r.activity === 'aucun').length },
    ].filter((i) => i.value > 0);
  });

  constructor() {
    this.data.load();
  }
}
