import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UserApi } from '../../../core/api/user.api';
import { User } from '../../../core/api/user.models';
import { AuthSession } from '../../../core/session/auth-session';
import { formatDateFr } from '../../../core/util/dates';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { StatCardComponent } from '../../../shared/ui/stat-card';
import { TabItem, TabsComponent } from '../../../shared/ui/tabs';
import { SectionState } from '../../dossier/data/section-state';
import { SanteStore } from '../../sante/data/sante-store';
import { summarize } from '../data/nutrition-utils';
import { BilanCardComponent } from '../ui/bilan-card';
import { NutritionJournalComponent } from '../ui/nutrition-journal';
import { NutritionTrendsComponent } from '../ui/nutrition-trends';

@Component({
  selector: 'app-ma-nutrition',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DecimalPipe, RouterLink, EmptyStateComponent, ErrorStateComponent, IconComponent, PageHeaderComponent, StatCardComponent, TabsComponent,
    BilanCardComponent, NutritionJournalComponent, NutritionTrendsComponent,
  ],
  template: `
    <div class="pt-page" style="--acc: var(--mod-nutrition)">
      <app-page-header title="Ma nutrition" subtitle="Votre alimentation, votre hydratation et votre poids, au fil des jours."
        [crumbs]="[{ label: 'Accueil', link: '/patient' }, { label: 'Nutrition' }]">
        <a class="btn btn-primary" routerLink="/patient/sante"><app-icon name="plus" size="sm" /> Saisir ma journée</a>
      </app-page-header>

      @switch (store.status()) {
        @case ('loading') { <div class="card" aria-busy="true" aria-label="Chargement"><div class="skeleton" style="height:240px"></div></div> }
        @case ('error') { <app-error-state [error]="store.error()" title="Impossible de charger votre suivi" (retry)="store.reload()" /> }
        @default {
          @if (store.journees().length === 0) {
            <app-empty-state art="chart" title="Aucune journée enregistrée"
              message="Saisissez votre première journée dans « Santé quotidienne » : vos calories, votre eau bue et votre poids apparaîtront ici." />
          } @else {
            <div class="grid cols-4 stagger">
              <app-stat-card label="Journées (30 j)" [value]="s().entries" icon="calendar" accent="var(--mod-nutrition)"
                [hint]="s().lastDate ? 'Dernière : ' + fmt(s().lastDate!) : ''" />
              <app-stat-card label="Calories moyennes" [value]="s().avgCalories === null ? '—' : (s().avgCalories | number: '1.0-0') + ' kcal'" icon="leaf" accent="var(--mod-nutrition)" hint="Sur 30 jours" />
              <app-stat-card label="Eau bue (moyenne)" [value]="(s().avgEau | number: '1.0-1') ?? '—'" icon="drop" accent="var(--mod-rdv)" hint="Sur 30 jours" />
              <app-stat-card label="Poids" [value]="s().lastPoids === null ? '—' : (s().lastPoids | number: '1.0-1') + ' kg'" icon="activity" accent="var(--mod-sante)"
                [hint]="s().lastImc === null ? 'Dernière valeur saisie' : 'IMC ' + (s().lastImc | number: '1.0-1')" />
            </div>

            @if (patientId(); as id) { <app-bilan-card style="margin-top:var(--s3)" [patientId]="id" /> }

            <app-tabs [tabs]="tabs" [selected]="tab()" (selectedChange)="tab.set($event)" label="Ma nutrition" />
            <div role="tabpanel" [id]="'panel-' + tab()" [attr.aria-labelledby]="'tab-' + tab()" tabindex="0" style="margin-top:var(--s3)">
              @if (tab() === 'courbes') { <app-nutrition-trends [journees]="store.journees()" /> } @else { <app-nutrition-journal [journees]="store.journees()" /> }
            </div>
          }
        }
      }

      <section class="card" style="margin-top:var(--s4)" aria-labelledby="mn-pros">
        <div class="card-head"><h2 id="mn-pros">Les nutritionnistes de SANTÉA</h2><p>Annuaire de la plateforme</p></div>
        @switch (pros.status()) {
          @case ('loading') { <div class="skeleton" style="height:80px" aria-busy="true"></div> }
          @case ('error') { <app-error-state [error]="pros.error()" title="Annuaire indisponible" (retry)="loadPros()" /> }
          @default {
            @if ((pros.data() ?? []).length === 0) {
              <app-empty-state art="search" title="Aucun nutritionniste" message="Aucun nutritionniste n’est encore inscrit sur la plateforme." />
            } @else {
              <ul class="pros">
                @for (u of pros.data() ?? []; track u.id) {
                  <li>
                    <span class="avatar" aria-hidden="true">{{ u.prenom.charAt(0) }}{{ u.nom.charAt(0) }}</span>
                    <div><strong>{{ u.prenom }} {{ u.nom }}</strong><p class="muted">{{ u.specialite || 'Nutrition' }}</p></div>
                  </li>
                }
              </ul>
            }
          }
        }
      </section>

    </div>
  `,
  styles: `
    .grid { margin-bottom: var(--s3); }
    .pros { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s2); grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); }
    .pros li { display: flex; align-items: center; gap: var(--s1); padding: var(--s2); border: 1px solid var(--border); border-radius: var(--radius); }
    .pros p { margin: 0; font-size: .9rem; }
  `,
})
export class MaNutritionPage {
  protected readonly store = inject(SanteStore);
  private readonly session = inject(AuthSession);
  private readonly users = inject(UserApi);

  protected readonly pros = new SectionState<User[]>();
  protected readonly tab = signal('courbes');
  protected readonly tabs: TabItem[] = [
    { id: 'courbes', label: 'Courbes' },
    { id: 'journal', label: 'Journal d’alimentation' },
  ];
  protected readonly fmt = formatDateFr;
  protected readonly patientId = computed(() => this.session.user()?.id ?? null);
  protected readonly s = computed(() => summarize(this.store.journees(), 30));

  constructor() {
    const id = this.session.user()?.id;
    if (id !== undefined) this.store.ensureLoaded(id);
    this.loadPros();
  }

  protected loadPros(): void {
    this.pros.load(this.users.list('NUTRITIONNISTE'));
  }
}
