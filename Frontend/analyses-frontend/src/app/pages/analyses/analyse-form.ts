import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AnalyseApi } from '../../core/api/analyse.api';
import { Analyse } from '../../core/api/models';
import { ApiError } from '../../core/http/api-error';
import { IconComponent } from '../../shared/ui/icon';
import { SlideOverComponent } from '../../shared/ui/slide-over';

@Component({
  selector: 'app-analyse-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, SlideOverComponent, IconComponent],
  template: `
    <app-slide-over [title]="analyse() ? 'Modifier l’analyse' : 'Nouvelle analyse'"
                    [subtitle]="analyse() ? 'Analyse n°' + analyse()!.id : 'Définir un type d’analyse médicale'"
                    (closed)="closed.emit()">
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        @if (formError()) {
          <div class="banner danger" role="alert"><app-icon name="alert" size="sm" /> <span>{{ formError() }}</span></div>
        }

        <div class="field">
          <label for="af-nom">Nom de l'analyse *</label>
          <input id="af-nom" class="input" formControlName="nom" placeholder="Ex. Glycémie à jeun" data-autofocus
                 [class.invalid]="invalid(form.controls.nom)" [attr.aria-invalid]="invalid(form.controls.nom)" aria-describedby="af-nom-e" />
          <span id="af-nom-e" class="err" [hidden]="!invalid(form.controls.nom)"><app-icon name="alert" size="sm" /> {{ message(form.controls.nom) }}</span>
        </div>

        <div class="field">
          <label for="af-unite">Unité *</label>
          <input id="af-unite" class="input" formControlName="unite" placeholder="Ex. g/L, mmol/L, mg/dL"
                 [class.invalid]="invalid(form.controls.unite)" [attr.aria-invalid]="invalid(form.controls.unite)" aria-describedby="af-unite-e" />
          <span id="af-unite-e" class="err" [hidden]="!invalid(form.controls.unite)"><app-icon name="alert" size="sm" /> {{ message(form.controls.unite) }}</span>
        </div>

        <div class="field">
          <label for="af-desc">Description</label>
          <textarea id="af-desc" class="textarea" formControlName="description" placeholder="À quoi sert cette analyse ? (facultatif)"></textarea>
        </div>

        <div class="form-actions">
          <button type="button" class="btn btn-ghost" (click)="closed.emit()">Annuler</button>
          <button type="submit" class="btn btn-primary" [disabled]="saving()">
            @if (saving()) { Enregistrement… } @else { <app-icon name="check" size="sm" /> Enregistrer }
          </button>
        </div>
      </form>
    </app-slide-over>
  `,
})
export class AnalyseFormComponent {
  readonly analyse = input<Analyse | null>(null);
  readonly saved = output<Analyse>();
  readonly closed = output<void>();

  private readonly api = inject(AnalyseApi);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly saving = signal(false);
  protected readonly formError = signal('');

  protected readonly form = this.fb.group({
    nom: this.fb.control('', [Validators.required, Validators.maxLength(120)]),
    unite: this.fb.control('', [Validators.required, Validators.maxLength(30)]),
    description: this.fb.control(''),
  });

  ngOnInit(): void {
    const a = this.analyse();
    if (a) this.form.patchValue({ nom: a.nom, unite: a.unite, description: a.description ?? '' });
  }

  protected invalid(c: FormControl): boolean { return c.invalid && (c.touched || c.dirty); }

  protected message(c: FormControl): string {
    if (c.errors?.['server']) return c.errors['server'];
    if (c.errors?.['required']) return 'Ce champ est obligatoire.';
    if (c.errors?.['maxlength']) return `Maximum ${c.errors['maxlength'].requiredLength} caractères.`;
    return 'Valeur invalide.';
  }

  protected submit(): void {
    this.formError.set('');
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    const body = { nom: v.nom.trim(), unite: v.unite.trim(), description: v.description.trim() || null };
    const current = this.analyse();
    this.saving.set(true);
    (current ? this.api.update(current.id, body) : this.api.create(body)).subscribe({
      next: (a) => { this.saving.set(false); this.saved.emit(a); },
      error: (e: ApiError) => {
        this.saving.set(false);
        let handled = false;
        for (const [field, msg] of Object.entries(e.fieldErrors ?? {})) {
          const ctrl = (this.form.controls as Record<string, FormControl>)[field];
          if (ctrl) { ctrl.setErrors({ server: msg.charAt(0).toUpperCase() + msg.slice(1) + '.' }); ctrl.markAsTouched(); handled = true; }
        }
        if (!handled) this.formError.set(e.detail);
      },
    });
  }
}
