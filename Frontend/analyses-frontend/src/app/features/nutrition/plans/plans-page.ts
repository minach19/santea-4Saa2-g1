import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Observable, forkJoin, map, of, switchMap, tap } from 'rxjs';
import { NutritionApi, PlanNutritionnel, RepasPlanifie, StatutPlan } from '../../../core/api/nutrition.api';
import { isApiError } from '../../../core/http/api-error';
import { AuthSession } from '../../../core/session/auth-session';
import { ConfirmService } from '../../../core/ui/confirm.service';
import { ToastService } from '../../../core/ui/toast.service';
import { toIsoDate } from '../../../core/util/dates';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';
import { HeaderStat, PageHeaderComponent } from '../../../shared/ui/page-header';
import { SlideOverComponent } from '../../../shared/ui/slide-over';
import { CoachingService } from '../../coaching/coaching.service';
import { SectionState } from '../../dossier/data/section-state';
import { UserDirectory } from '../../rendezvous/data/user-directory';
import { MealFormComponent } from './meal-form';
import { PlanFormComponent } from './plan-form';
import { PLAN_STATUTS, PlansMode, TYPE_REPAS } from './plan-labels';

const SUBTITLES: Readonly<Record<PlansMode, string>> = {
  patient: '',
  nutritionniste: '',
  coach: 'Les plans alimentaires des patients que vous entraînez, pour adapter leurs séances.',
  admin: 'Tous les plans de la plateforme, avec leurs repas.',
};
const CRUMBS: Readonly<Record<PlansMode, { label: string; link?: string }[]>> = {
  patient: [{ label: 'Accueil', link: '/patient' }, { label: 'Nutrition', link: '/patient/nutrition' }, { label: 'Plans' }],
  nutritionniste: [{ label: 'Nutritionniste', link: '/nutritionniste' }, { label: 'Plans' }],
  coach: [{ label: 'Coach', link: '/coach' }, { label: 'Nutrition' }, { label: 'Plans' }],
  admin: [{ label: 'Administration', link: '/admin' }, { label: 'Nutrition', link: '/admin/nutrition' }, { label: 'Plans' }],
};

/** Plans nutritionnels du patient ou du nutritionniste connecté, ou consultation par le coach et l'administrateur (donnée de route `mode`). */
@Component({
  selector: 'app-plans-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, EmptyStateComponent, ErrorStateComponent, IconComponent, PageHeaderComponent, SlideOverComponent, PlanFormComponent, MealFormComponent],
  template: `
    <div class="page" style="--acc: var(--mod-nutrition)">
      <app-page-header [title]="patient() ? 'Mon programme nutritionnel' : 'Plans nutritionnels'"
        [subtitle]="subtitle()" [stats]="stats()" [crumbs]="crumbs()">
        @if (canEdit()) { <button type="button" class="btn btn-primary" (click)="edit(null)"><app-icon name="plus" size="sm" /> Nouveau plan</button> }
      </app-page-header>

      @switch (plans.status()) {
        @case ('loading') { <div class="card" aria-busy="true" aria-label="Chargement"><div class="skeleton" style="height:220px"></div></div> }
        @case ('error') { <app-error-state [error]="plans.error()" title="Impossible de charger les plans" (retry)="load()" /> }
        @default {
          @if ((plans.data() ?? []).length === 0) {
            <app-empty-state art="chart" title="Aucun plan nutritionnel" [message]="emptyMessage()" />
          } @else {
            <ul class="plans">
              @for (p of plans.data() ?? []; track p.id) {
                <li class="card">
                  <div class="top">
                    <span [class]="'badge ' + statut(p.statut).tone">{{ statut(p.statut).label }}</span>
                    @if (canEdit()) { <span class="acts">
                      <button type="button" class="btn-icon" (click)="edit(p)" [attr.aria-label]="'Modifier ' + p.titre"><app-icon name="edit" size="sm" /></button>
                      <button type="button" class="btn-icon danger" (click)="remove(p)" [attr.aria-label]="'Supprimer ' + p.titre"><app-icon name="trash" size="sm" /></button>
                    </span> }
                  </div>
                  <div>
                    <h2>{{ p.titre }}</h2>
                    <p class="muted desc">{{ p.description || 'Aucune description.' }}</p>
                  </div>
                  <div class="facts2">
                    <span><app-icon name="activity" size="sm" /> <b>Objectif</b> {{ p.objectifNutritionnel }}</span>
                    <span><app-icon name="user" size="sm" /> <b>{{ patient() ? 'Nutritionniste' : 'Patient' }}</b> {{ dir.name('' + (patient() ? p.nutritionistId : p.patientId)) }}</span>
                    @if (!canEdit()) { <span><app-icon name="leaf" size="sm" /> <b>Nutritionniste</b> {{ dir.name('' + p.nutritionistId) }}</span> }
                  </div>
                  @if (progress(p); as g) {
                    <div class="period">
                      <div class="bar" role="progressbar" aria-label="Avancement de la période" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="g.percent"><i [style.width.%]="g.percent"></i></div>
                      <p><span>{{ p.dateDebut | date: 'dd/MM/yyyy' }}</span><strong>{{ g.label }}</strong><span>{{ p.dateFin | date: 'dd/MM/yyyy' }}</span></p>
                    </div>
                  }
                  <div class="mhead">
                    <h3>Repas @if (kcal(p); as k) { <small class="muted num">{{ k }} kcal au total</small> }</h3>
                    @if (canEdit()) { <button type="button" class="btn btn-ghost btn-sm" (click)="editMeal(p.id, null)"><app-icon name="plus" size="sm" /> Ajouter</button> }
                  </div>
                  @if (p.repas?.length) {
                    <ul class="meals" aria-label="Repas planifiés">
                      @for (r of byTime(p.repas); track r.id) {
                        <li>
                          <time class="num">{{ r.heurePrevue?.slice(0, 5) ?? '—' }}</time>
                          <div>
                            <strong>{{ r.nomRepas }}</strong>
                            <span class="muted">{{ types[r.typeRepas] }}@if (r.caloriesEstimees !== null) { · {{ r.caloriesEstimees }} kcal }</span>
                            @if (r.description) { <p class="muted">{{ r.description }}</p> }
                          </div>
                          @if (canEdit()) { <span class="acts">
                            <button type="button" class="btn-icon" (click)="editMeal(p.id, r)" [attr.aria-label]="'Modifier ' + r.nomRepas"><app-icon name="edit" size="sm" /></button>
                            <button type="button" class="btn-icon danger" (click)="removeMeal(r)" [attr.aria-label]="'Supprimer ' + r.nomRepas"><app-icon name="x" size="sm" /></button>
                          </span> }
                        </li>
                      }
                    </ul>
                  } @else { <p class="muted none">Aucun repas planifié pour le moment.</p> }
                </li>
              }
            </ul>
          }
        }
      }
    </div>

    @if (meal(); as m) {
      <app-slide-over [title]="m.repas ? 'Modifier le repas' : 'Ajouter un repas'" (closed)="meal.set(null)">
        <app-meal-form [planId]="m.planId" [meal]="m.repas" (saved)="onMealSaved()" (cancelled)="meal.set(null)" />
      </app-slide-over>
    }
    @if (formOpen()) {
      <app-slide-over [title]="editing() ? 'Modifier le plan' : 'Nouveau plan'" (closed)="formOpen.set(false)">
        <app-plan-form [mode]="mode()" [meId]="meId" [plan]="editing()" (saved)="onSaved()" (cancelled)="formOpen.set(false)" />
      </app-slide-over>
    }
  `,
  styles: `
    .plans { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s3); grid-template-columns: repeat(auto-fit, minmax(min(420px, 100%), 1fr)); }
    .plans > li { display: flex; flex-direction: column; gap: 18px; border-top: 3px solid var(--mod-nutrition); }
    .top, .mhead { display: flex; align-items: center; justify-content: space-between; gap: var(--s1); }
    .acts { display: flex; gap: 2px; }
    h2 { font-size: 1.3rem; margin-bottom: 4px; }
    .desc { white-space: pre-line; overflow-wrap: anywhere; }
    .facts2 { display: grid; gap: 8px; font-size: .92rem; }
    .facts2 span { display: flex; align-items: center; gap: 8px; }
    .facts2 app-icon { color: var(--mod-nutrition); }
    .facts2 b { font-weight: 600; color: var(--muted); }
    .bar { height: 8px; border-radius: 99px; background: var(--surface-2); overflow: hidden; }
    .bar i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, var(--mod-nutrition), var(--primary)); }
    .period p { display: flex; justify-content: space-between; gap: 8px; margin: 8px 0 0; font-size: .82rem; color: var(--muted); font-variant-numeric: tabular-nums; }
    .period strong { color: var(--text); }
    .mhead h3 { margin: 0; font-size: 1rem; }
    .mhead small { margin-left: 6px; font-weight: 500; }
    .meals { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
    .meals li { display: grid; grid-template-columns: auto 1fr auto; gap: 14px; align-items: center; padding: 10px 8px 10px 14px; border-radius: var(--radius); background: var(--surface-2); }
    .meals time { font-weight: 750; }
    .meals strong { display: block; }
    .meals span, .meals p, .none { font-size: .88rem; }
  `,
})
export class PlansPage {
  readonly mode = input.required<PlansMode>();
  protected readonly patient = computed(() => this.mode() === 'patient');
  protected readonly canEdit = computed(() => this.patient() || this.mode() === 'nutritionniste');
  protected readonly subtitle = computed(() => SUBTITLES[this.mode()]);
  protected readonly crumbs = computed(() => CRUMBS[this.mode()]);
  protected readonly emptyMessage = computed(() =>
    this.canEdit() ? 'Créez un premier plan avec le bouton « Nouveau plan ».' : this.mode() === 'coach' ? 'Les plans des patients de vos programmes apparaîtront ici.' : 'Les plans créés par les nutritionnistes apparaîtront ici.',
  );

  private readonly api = inject(NutritionApi);
  private readonly coaching = inject(CoachingService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  protected readonly dir = inject(UserDirectory);
  protected readonly meId = inject(AuthSession).user()?.id ?? 0;

  protected readonly plans = new SectionState<PlanNutritionnel[]>();
  protected readonly formOpen = signal(false);
  protected readonly editing = signal<PlanNutritionnel | null>(null);
  protected readonly types = TYPE_REPAS;
  protected readonly statut = (s: StatutPlan) => PLAN_STATUTS.find((x) => x.id === s) ?? { id: s, label: s, tone: '' };

  protected readonly meal = signal<{ planId: number; repas: RepasPlanifie | null } | null>(null);
  protected readonly stats = computed<HeaderStat[]>(() => {
    const list = this.plans.data();
    if (!list?.length) return [];
    const others = new Set(list.map((p) => p.patientId)).size;
    return [
      { label: 'Plans actifs', value: list.filter((p) => p.statut === 'ACTIF').length },
      { label: 'Repas planifiés', value: list.reduce((n, p) => n + (p.repas?.length ?? 0), 0) },
      this.patient() ? { label: 'Plans au total', value: list.length } : { label: 'Patients suivis', value: others },
    ];
  });

  protected progress(p: PlanNutritionnel): { percent: number; label: string } | null {
    const start = Date.parse(p.dateDebut), end = Date.parse(p.dateFin), today = Date.parse(toIsoDate(new Date()));
    if (Number.isNaN(start) || Number.isNaN(end)) return null;
    const day = 86_400_000;
    if (today < start) return { percent: 0, label: `Commence dans ${(start - today) / day} j` };
    if (today > end) return { percent: 100, label: 'Période terminée' };
    return { percent: Math.round(((today - start + day) / (end - start + day)) * 100), label: `Encore ${(end - today) / day + 1} j` };
  }

  protected kcal(p: PlanNutritionnel): number {
    return (p.repas ?? []).reduce((n, r) => n + (r.caloriesEstimees ?? 0), 0);
  }

  protected byTime(meals: RepasPlanifie[] | null): RepasPlanifie[] {
    return [...(meals ?? [])].sort((a, b) => (a.heurePrevue ?? '').localeCompare(b.heurePrevue ?? ''));
  }

  protected editMeal(planId: number, repas: RepasPlanifie | null): void {
    this.meal.set({ planId, repas });
  }

  protected onMealSaved(): void {
    this.toast.success(this.meal()?.repas ? 'Repas modifié.' : 'Repas ajouté.');
    this.meal.set(null);
    this.load();
  }

  protected async removeMeal(r: RepasPlanifie): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Supprimer ce repas ?', message: `« ${r.nomRepas} » sera retiré du plan.`, confirmLabel: 'Supprimer', danger: true });
    if (!ok) return;
    this.api.deleteMeal(r.id).subscribe({
      next: () => { this.toast.success('Repas supprimé.'); this.load(); },
      error: (e: unknown) => this.toast.error(isApiError(e) ? e.detail : 'Impossible de supprimer ce repas.'),
    });
  }

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.plans.load(
      this.fetch().pipe(
        tap((list) => this.dir.ensure(list.flatMap((p) => [String(p.patientId), String(p.nutritionistId)]))),
      ),
    );
  }

  private fetch(): Observable<PlanNutritionnel[]> {
    switch (this.mode()) {
      case 'patient': return this.api.plansOfPatient(this.meId);
      case 'nutritionniste': return this.api.plansOfNutritionist(this.meId);
      case 'admin': return this.api.allPlans();
      case 'coach':
        return this.coaching.listerProgrammes().pipe(
          switchMap((programmes) => {
            const mine = [...new Set(programmes.filter((p) => p.coachId === this.meId).map((p) => p.patientId))];
            return mine.length ? forkJoin(mine.map((id) => this.api.plansOfPatient(id))) : of([]);
          }),
          map((lists) => lists.flat()),
        );
    }
  }

  protected edit(plan: PlanNutritionnel | null): void {
    this.editing.set(plan);
    this.formOpen.set(true);
  }

  protected onSaved(): void {
    this.toast.success(this.editing() ? 'Plan nutritionnel modifié.' : 'Plan nutritionnel ajouté.');
    this.formOpen.set(false);
    this.load();
  }

  protected async remove(plan: PlanNutritionnel): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Supprimer ce plan ?', message: `Le plan « ${plan.titre} » sera supprimé définitivement.`, confirmLabel: 'Supprimer', danger: true });
    if (!ok) return;
    this.api.delete(plan.id).subscribe({
      next: () => { this.toast.success('Plan nutritionnel supprimé.'); this.load(); },
      error: (e: unknown) => this.toast.error(isApiError(e) ? e.detail : 'Impossible de supprimer ce plan.'),
    });
  }
}
