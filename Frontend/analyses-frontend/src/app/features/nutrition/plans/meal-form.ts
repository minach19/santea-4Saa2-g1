import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NutritionApi, RepasPlanifie, TypeRepas } from '../../../core/api/nutrition.api';
import { isApiError } from '../../../core/http/api-error';
import { TYPE_REPAS } from './plan-labels';

/** Ajout ou modification d'un repas d'un plan nutritionnel. */
@Component({
  selector: 'app-meal-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      @if (error()) { <p class="banner danger" role="alert">{{ error() }}</p> }
      <div class="field">
        <span class="label" id="mf-type">Moment de la journée</span>
        <div class="types" role="radiogroup" aria-labelledby="mf-type">
          @for (t of types; track t.id) {
            <label><input type="radio" formControlName="typeRepas" [value]="t.id" /><span>{{ t.label }}</span></label>
          }
        </div>
      </div>
      <div class="field">
        <label for="mf-nom">Nom du repas *</label>
        <input id="mf-nom" class="input" maxlength="255" formControlName="nomRepas" placeholder="Ex. Salade de poulet grillé" />
      </div>
      <div class="two">
        <div class="field">
          <label for="mf-heure">Heure prévue *</label>
          <input id="mf-heure" class="input" type="time" formControlName="heurePrevue" />
        </div>
        <div class="field">
          <label for="mf-kcal">Calories (kcal) *</label>
          <input id="mf-kcal" class="input" type="number" min="0" step="1" formControlName="caloriesEstimees" />
        </div>
      </div>
      <div class="field">
        <label for="mf-desc">Description</label>
        <textarea id="mf-desc" class="textarea" maxlength="2000" formControlName="description" placeholder="Ingrédients, quantités, conseils…"></textarea>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-ghost" (click)="cancelled.emit()">Annuler</button>
        <button type="submit" class="btn btn-primary" [disabled]="saving()">{{ saving() ? 'Enregistrement…' : meal() ? 'Enregistrer' : 'Ajouter le repas' }}</button>
      </div>
    </form>
  `,
  styles: `
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s2); }
    .types { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .types label { position: relative; cursor: pointer; }
    .types input { position: absolute; opacity: 0; inset: 0; }
    .types span { display: block; padding: 10px 12px; border: 1px solid var(--border); border-radius: var(--radius); font-weight: 600; font-size: .9rem; text-align: center; transition: border-color .2s, background-color .2s; }
    .types input:checked + span { border-color: var(--mod-nutrition); background: color-mix(in srgb, var(--mod-nutrition) 16%, transparent); }
    .types input:focus-visible + span { outline: 2px solid var(--focus); outline-offset: 2px; }
  `,
})
export class MealFormComponent {
  readonly planId = input.required<number>();
  readonly meal = input<RepasPlanifie | null>(null);
  readonly saved = output<void>();
  readonly cancelled = output<void>();

  private readonly api = inject(NutritionApi);
  protected readonly types = (Object.keys(TYPE_REPAS) as TypeRepas[]).map((id) => ({ id, label: TYPE_REPAS[id] }));
  protected readonly saving = signal(false);
  protected readonly error = signal('');

  protected readonly form = inject(FormBuilder).nonNullable.group({
    nomRepas: ['', [Validators.required, Validators.pattern(/\S/)]],
    typeRepas: ['DEJEUNER' as TypeRepas],
    description: [''],
    caloriesEstimees: [null as number | null, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],
    heurePrevue: ['', Validators.required],
  });

  ngOnInit(): void {
    const m = this.meal();
    if (m) this.form.setValue({ nomRepas: m.nomRepas, typeRepas: m.typeRepas, description: m.description ?? '', caloriesEstimees: m.caloriesEstimees, heurePrevue: m.heurePrevue?.slice(0, 5) ?? '' });
  }

  protected save(): void {
    if (this.form.invalid) {
      this.error.set('Indiquez le nom, l’heure et les calories (nombre entier positif).');
      return;
    }
    const v = this.form.getRawValue();
    const body = { ...v, nomRepas: v.nomRepas.trim(), description: v.description.trim() || null };
    const m = this.meal();
    this.saving.set(true);
    this.error.set('');
    (m ? this.api.updateMeal(m.id, body) : this.api.addMeal(this.planId(), body)).subscribe({
      next: () => this.saved.emit(),
      error: (e: unknown) => {
        this.saving.set(false);
        this.error.set(isApiError(e) ? e.detail : 'Impossible d’enregistrer ce repas.');
      },
    });
  }
}
