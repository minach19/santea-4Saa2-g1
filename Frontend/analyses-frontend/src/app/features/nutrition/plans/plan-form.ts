import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NutritionApi, PlanNutritionnel, StatutPlan } from '../../../core/api/nutrition.api';
import { UserApi } from '../../../core/api/user.api';
import { User } from '../../../core/api/user.models';
import { isApiError } from '../../../core/http/api-error';
import { SectionState } from '../../dossier/data/section-state';
import { PLAN_STATUTS, PlansMode } from './plan-labels';

/** Création ou modification d'un plan. Le patient choisit son nutritionniste ; le nutritionniste choisit le patient. */
@Component({
  selector: 'app-plan-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      @if (error()) { <p class="banner danger" role="alert">{{ error() }}</p> }

      <div class="field">
        <label for="pf-person">{{ mode() === 'patient' ? 'Nutritionniste' : 'Patient' }} *</label>
        <select id="pf-person" class="select" formControlName="personId" [class.invalid]="bad('personId')">
          <option [ngValue]="0" disabled>{{ people.status() === 'loading' ? 'Chargement…' : 'Sélectionnez' }}</option>
          @for (u of options(); track u.id) { <option [ngValue]="u.id">{{ u.label }}</option> }
        </select>
        @if (people.status() === 'error') { <p class="err" role="alert">Impossible de charger la liste.</p> }
        @if (bad('personId')) { <p class="err">Ce choix est obligatoire.</p> }
      </div>
      <div class="field">
        <label for="pf-titre">Titre *</label>
        <input id="pf-titre" class="input" maxlength="255" formControlName="titre" placeholder="Ex. Programme alimentaire équilibré" [class.invalid]="bad('titre')" />
        @if (bad('titre')) { <p class="err">Le titre est obligatoire.</p> }
      </div>
      <div class="field">
        <label for="pf-objectif">Objectif nutritionnel *</label>
        <input id="pf-objectif" class="input" maxlength="255" formControlName="objectifNutritionnel" placeholder="Ex. Perte de poids, équilibre alimentaire" [class.invalid]="bad('objectifNutritionnel')" />
        @if (bad('objectifNutritionnel')) { <p class="err">L’objectif est obligatoire.</p> }
      </div>
      <div class="field">
        <label for="pf-desc">Description{{ mode() === 'patient' ? ' *' : '' }}</label>
        <textarea id="pf-desc" class="textarea" maxlength="2000" formControlName="description" [class.invalid]="bad('description')"></textarea>
        @if (bad('description')) { <p class="err">La description est obligatoire.</p> }
      </div>
      <div class="dates">
        <div class="field">
          <label for="pf-debut">Date de début *</label>
          <input id="pf-debut" class="input" type="date" formControlName="dateDebut" [class.invalid]="bad('dateDebut')" />
        </div>
        <div class="field">
          <label for="pf-fin">Date de fin *</label>
          <input id="pf-fin" class="input" type="date" formControlName="dateFin" [min]="form.controls.dateDebut.value" [class.invalid]="bad('dateFin')" />
        </div>
      </div>
      <div class="field">
        <label for="pf-statut">Statut</label>
        <select id="pf-statut" class="select" formControlName="statut">
          @for (s of statuts; track s.id) { <option [value]="s.id">{{ s.label }}</option> }
        </select>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-ghost" (click)="cancelled.emit()">Annuler</button>
        <button type="submit" class="btn btn-primary" [disabled]="saving()">{{ saving() ? 'Enregistrement…' : plan() ? 'Enregistrer' : 'Créer le plan' }}</button>
      </div>
    </form>
  `,
  styles: `.dates { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s2); } @media (max-width: 480px) { .dates { grid-template-columns: 1fr; gap: 0; } }`,
})
export class PlanFormComponent {
  readonly mode = input.required<PlansMode>();
  /** Utilisateur connecté : patient ou nutritionniste selon le mode. */
  readonly meId = input.required<number>();
  readonly plan = input<PlanNutritionnel | null>(null);
  readonly saved = output<void>();
  readonly cancelled = output<void>();

  private readonly api = inject(NutritionApi);
  private readonly users = inject(UserApi);
  protected readonly people = new SectionState<User[]>();
  protected readonly statuts = PLAN_STATUTS;
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  private readonly submitted = signal(false);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    personId: [0, Validators.min(1)],
    titre: ['', [Validators.required, Validators.pattern(/\S/)]],
    objectifNutritionnel: ['', [Validators.required, Validators.pattern(/\S/)]],
    description: [''],
    dateDebut: ['', Validators.required],
    dateFin: ['', Validators.required],
    statut: ['BROUILLON' as StatutPlan],
  });

  /** Comptes actifs, plus la personne déjà liée au plan si elle n'est plus dans la liste. */
  protected readonly options = computed(() => {
    const list = (this.people.data() ?? []).filter((u) => u.statut === 'ACTIF').map((u) => ({ id: u.id, label: `${u.prenom} ${u.nom}` }));
    const p = this.plan();
    const current = p ? (this.mode() === 'patient' ? p.nutritionistId : p.patientId) : 0;
    return current && !list.some((u) => u.id === current) ? [{ id: current, label: `n° ${current}` }, ...list] : list;
  });

  ngOnInit(): void {
    const patient = this.mode() === 'patient';
    if (patient) this.form.controls.description.addValidators([Validators.required, Validators.pattern(/\S/)]);
    this.people.load(this.users.list(patient ? 'NUTRITIONNISTE' : 'PATIENT'));
    const p = this.plan();
    if (p) {
      this.form.setValue({
        personId: patient ? p.nutritionistId : p.patientId, titre: p.titre, objectifNutritionnel: p.objectifNutritionnel,
        description: p.description ?? '', dateDebut: p.dateDebut, dateFin: p.dateFin, statut: p.statut,
      });
    }
  }

  protected bad(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || this.submitted());
  }

  protected save(): void {
    this.submitted.set(true);
    this.error.set('');
    if (this.form.invalid) {
      this.error.set('Veuillez remplir tous les champs obligatoires.');
      return;
    }
    const { personId, ...v } = this.form.getRawValue();
    if (v.dateFin < v.dateDebut) {
      this.error.set('La date de fin doit être après la date de début.');
      return;
    }
    const patient = this.mode() === 'patient';
    const body = {
      ...v, titre: v.titre.trim(), description: v.description.trim(), objectifNutritionnel: v.objectifNutritionnel.trim(),
      patientId: patient ? this.meId() : personId, nutritionistId: patient ? personId : this.meId(),
    };
    const p = this.plan();
    this.saving.set(true);
    (p ? this.api.update(p.id, body) : this.api.create(body)).subscribe({
      next: () => this.saved.emit(),
      error: (e: unknown) => {
        this.saving.set(false);
        this.error.set(isApiError(e) ? e.detail : 'Impossible d’enregistrer le plan nutritionnel.');
      },
    });
  }
}
