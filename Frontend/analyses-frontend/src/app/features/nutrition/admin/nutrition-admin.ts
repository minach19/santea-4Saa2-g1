import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { IconComponent } from '../../../shared/ui/icon';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { StatCardComponent } from '../../../shared/ui/stat-card';
import { ProfessionalsTableComponent } from '../../professionnels/professionals-table';
import { NutritionData } from '../data/nutrition-data';

@Component({
  selector: 'app-nutrition-admin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, IconComponent, PageHeaderComponent, StatCardComponent, ProfessionalsTableComponent],
  template: `
    <div class="page" style="--acc: var(--mod-nutrition)">
      <app-page-header title="Nutrition" subtitle="Les nutritionnistes de la plateforme et les chiffres de nutrition de l’ensemble des patients."
        [crumbs]="[{ label: 'Administration' }, { label: 'Nutrition' }]" />

      <section aria-labelledby="na-fig" style="margin-bottom:var(--s4)">
        <div class="card-head"><h2 id="na-fig">Chiffres globaux</h2><p>Saisies des patients sur 30 jours</p></div>
        @if (data.status() === 'ready') {
          <div class="grid cols-4 stagger">
            <app-stat-card label="Patients" [value]="data.patients().length" icon="users" accent="var(--mod-nutrition)" [hint]="data.unavailable() ? data.unavailable() + ' suivi(s) indisponible(s)' : ''" />
            <app-stat-card label="Suivis cette semaine" [value]="o().activeRecent" icon="check" accent="var(--mod-sante)" />
            <app-stat-card label="Calories moyennes" [value]="o().summary.avgCalories === null ? '—' : (o().summary.avgCalories | number: '1.0-0') + ' kcal'" icon="leaf" accent="var(--mod-nutrition)" />
            <app-stat-card label="Eau bue (moyenne)" [value]="(o().summary.avgEau | number: '1.0-1') ?? '—'" icon="drop" accent="var(--mod-rdv)" />
          </div>
        } @else if (data.status() === 'error') {
          <p class="banner info" role="status"><app-icon name="info" size="sm" /> <span>Les chiffres de nutrition sont indisponibles pour le moment.</span></p>
        } @else {
          <div class="card" aria-busy="true" aria-label="Chargement"><div class="skeleton" style="height:84px"></div></div>
        }
      </section>

      <section aria-labelledby="na-pros">
        <div class="card-head"><h2 id="na-pros">Nutritionnistes</h2><p>Comptes du rôle NUTRITIONNISTE</p></div>
        <app-professionals-table role="NUTRITIONNISTE" icon="leaf" accent="var(--mod-nutrition)" [adminLinks]="true"
          emptyTitle="Aucun nutritionniste" emptyMessage="Les comptes nutritionnistes apparaîtront ici." />
      </section>

      <p class="banner info" role="status" style="margin-top:var(--s3)">
        <app-icon name="info" size="sm" />
        <span>Les plans nutritionnels se gèrent dans l’espace du nutritionniste et dans celui du patient. Cette page présente l’annuaire et l’activité.</span>
      </p>
    </div>
  `,
})
export class NutritionAdminPage {
  protected readonly data = inject(NutritionData);
  protected readonly o = this.data.overall;

  constructor() {
    this.data.load();
  }
}
