import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { UserApi } from '../../../core/api/user.api';
import { User } from '../../../core/api/user.models';
import { ApiError, isApiError } from '../../../core/http/api-error';
import { formatDateFr } from '../../../core/util/dates';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { StatCardComponent } from '../../../shared/ui/stat-card';
import { TabItem, TabsComponent } from '../../../shared/ui/tabs';
import { SanteStore } from '../../sante/data/sante-store';
import { summarize } from '../data/nutrition-utils';
import { NutritionJournalComponent } from '../ui/nutrition-journal';
import { NutritionTrendsComponent } from '../ui/nutrition-trends';

@Component({
  selector: 'app-nutrition-patient',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DecimalPipe, ErrorStateComponent, IconComponent, PageHeaderComponent, StatCardComponent, TabsComponent, NutritionJournalComponent,
    NutritionTrendsComponent,
  ],
  template: `
    <div class="page" style="--acc: var(--mod-nutrition)">
      <app-page-header [title]="patient() ? patient()!.prenom + ' ' + patient()!.nom : 'Patient'" subtitle="Suivi nutritionnel en lecture seule."
        [crumbs]="[{ label: 'Nutritionniste', link: '/nutritionniste' }, { label: 'Patients', link: '/nutritionniste/patients' }, { label: patient() ? patient()!.prenom + ' ' + patient()!.nom : 'Patient' }]" />

      @switch (lookup()) {
        @case ('loading') { <div class="card" aria-busy="true" aria-label="Chargement"><div class="skeleton" style="height:140px"></div></div> }
        @case ('error') { <app-error-state [error]="lookupError()" title="Patient introuvable" (retry)="reload()" /> }
        @default {
          @if (patient(); as p) {
            <div class="card id">
              <span class="avatar" aria-hidden="true">{{ p.prenom.charAt(0) }}{{ p.nom.charAt(0) }}</span>
              <div><strong>{{ p.prenom }} {{ p.nom }}</strong><p class="muted">Patient n° {{ p.id }}</p></div>
            </div>

            @switch (store.status()) {
              @case ('loading') { <div class="card" aria-busy="true" aria-label="Chargement"><div class="skeleton" style="height:260px"></div></div> }
              @case ('error') { <app-error-state [error]="store.error()" title="Impossible de charger le suivi" (retry)="store.reload()" /> }
              @default {
                <div class="grid cols-4 stagger">
                  <app-stat-card label="Journées (30 j)" [value]="s().entries" icon="calendar" accent="var(--mod-nutrition)"
                    [hint]="s().lastDate ? 'Dernière : ' + fmt(s().lastDate!) : 'Aucune journée'" />
                  <app-stat-card label="Calories moyennes" [value]="s().avgCalories === null ? '—' : (s().avgCalories | number: '1.0-0') + ' kcal'" icon="leaf" accent="var(--mod-nutrition)" hint="Sur 30 jours" />
                  <app-stat-card label="Eau bue (moyenne)" [value]="(s().avgEau | number: '1.0-1') ?? '—'" icon="drop" accent="var(--mod-rdv)" hint="Sur 30 jours" />
                  <app-stat-card label="Poids / IMC" [value]="weight()" icon="activity" accent="var(--mod-sante)" hint="Dernières valeurs saisies" />
                </div>

                <app-tabs [tabs]="tabs" [selected]="tab()" (selectedChange)="tab.set($event)" label="Suivi nutritionnel" />
                <div role="tabpanel" [id]="'panel-' + tab()" [attr.aria-labelledby]="'tab-' + tab()" tabindex="0" style="margin-top:var(--s3)">
                  @if (tab() === 'courbes') { <app-nutrition-trends [journees]="store.journees()" /> } @else { <app-nutrition-journal [journees]="store.journees()" /> }
                </div>

                <p class="banner info" role="status" style="margin-top:var(--s3)">
                  <app-icon name="info" size="sm" />
                  <span>Les plans alimentaires et les consultations de nutrition ne sont pas encore disponibles côté serveur : seules les données saisies par le patient sont affichées.</span>
                </p>
              }
            }
          }
        }
      }
    </div>
  `,
  styles: `
    .id { display: flex; align-items: center; gap: var(--s2); margin-bottom: var(--s3); }
    .grid { margin-bottom: var(--s3); }
  `,
})
export class NutritionPatientPage {
  readonly id = input.required<string>();

  protected readonly store = inject(SanteStore);
  private readonly users = inject(UserApi);

  protected readonly patient = signal<User | null>(null);
  protected readonly lookup = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly lookupError = signal<ApiError | null>(null);
  protected readonly tab = signal('courbes');
  protected readonly fmt = formatDateFr;
  protected readonly tabs: TabItem[] = [
    { id: 'courbes', label: 'Courbes' },
    { id: 'journal', label: 'Journal d’alimentation' },
  ];

  protected readonly s = computed(() => summarize(this.store.journees(), 30));
  protected readonly weight = computed(() => {
    const { lastPoids, lastImc } = this.s();
    if (lastPoids === null && lastImc === null) return '—';
    const poids = lastPoids === null ? '—' : `${lastPoids.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} kg`;
    return lastImc === null ? poids : `${poids} · ${lastImc.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}`;
  });

  constructor() {
    effect(() => {
      this.fetch(Number(this.id()));
    });
  }

  protected reload(): void {
    this.fetch(Number(this.id()));
  }

  private fetch(id: number): void {
    this.patient.set(null);
    this.lookupError.set(null);
    if (!Number.isInteger(id) || id <= 0) {
      this.lookupError.set({ status: 400, title: 'Numéro invalide', detail: 'Ce numéro de patient n’est pas valide.' });
      this.lookup.set('error');
      return;
    }
    this.lookup.set('loading');
    this.users.getFull(id).subscribe({
      next: (u) => {
        if (u.role !== 'PATIENT') {
          this.lookupError.set({ status: 400, title: 'Compte non patient', detail: 'Ce numéro ne correspond pas à un compte patient.' });
          this.lookup.set('error');
          return;
        }
        this.patient.set(u);
        this.lookup.set('ready');
        this.store.ensureLoaded(u.id);
      },
      error: (e: unknown) => {
        this.lookupError.set(isApiError(e) ? e : { status: -1, title: 'Erreur', detail: 'Une erreur inattendue est survenue.' });
        this.lookup.set('error');
      },
    });
  }
}
