import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AppointmentApi } from '../../../core/api/appointment.api';
import { Consultation, ConsultationRequest, RendezVous } from '../../../core/api/rdv.models';
import { ApiError, isApiError } from '../../../core/http/api-error';
import { ToastService } from '../../../core/ui/toast.service';
import { IconComponent } from '../../../shared/ui/icon';

/**
 * Saisie du compte rendu d'une consultation par le médecin. À la création, appointment-service
 * exige un rendez-vous « Confirmé » et le passe en « Terminé ». La date est enregistrée en texte AAAA-MM-JJ.
 */
@Component({
  selector: 'app-consultation-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, IconComponent],
  template: `
    <form class="card" [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <div class="card-head"><h2>{{ consultation() ? 'Modifier la consultation' : 'Rédiger la consultation' }}</h2></div>
      <div class="field">
        <label for="c-diag">Diagnostic</label>
        <textarea id="c-diag" class="textarea" formControlName="diagnostic" rows="3" [class.invalid]="invalid('diagnostic')"></textarea>
        @if (invalid('diagnostic')) { <span class="err"><app-icon name="alert" size="sm" /> Le diagnostic est obligatoire.</span> }
      </div>
      <div class="field"><label for="c-obs">Observations</label><textarea id="c-obs" class="textarea" formControlName="observations" rows="2"></textarea></div>
      <div class="field"><label for="c-rec">Recommandations</label><textarea id="c-rec" class="textarea" formControlName="recommandations" rows="2"></textarea></div>
      <div class="grid cols-2">
        <div class="field">
          <label for="c-date">Date de la consultation</label>
          <input id="c-date" class="input" type="date" formControlName="dateConsultation" [class.invalid]="invalid('dateConsultation')" />
        </div>
        <div class="field">
          <label for="c-duree">Durée (minutes)</label>
          <input id="c-duree" class="input" type="number" min="1" formControlName="duree" [class.invalid]="invalid('duree')" />
          @if (invalid('duree')) { <span class="err"><app-icon name="alert" size="sm" /> Indiquez une durée positive.</span> }
        </div>
      </div>
      @if (error(); as e) { <p class="banner danger" role="alert"><app-icon name="alert" size="sm" /> <span>{{ e.detail }}</span></p> }
      <div class="form-actions">
        <button type="button" class="btn btn-ghost" (click)="cancelled.emit()">Annuler</button>
        <button type="submit" class="btn btn-primary" [disabled]="saving()">{{ saving() ? 'Enregistrement…' : 'Enregistrer' }}</button>
      </div>
    </form>
  `,
})
export class ConsultationFormComponent {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly api = inject(AppointmentApi);
  private readonly toast = inject(ToastService);

  readonly rdv = input.required<RendezVous>();
  /** Consultation existante (modification). */
  readonly consultation = input<Consultation | null>(null);
  readonly saved = output<Consultation>();
  readonly cancelled = output<void>();

  protected readonly saving = signal(false);
  protected readonly error = signal<ApiError | null>(null);
  protected readonly form = this.fb.group({
    diagnostic: ['', Validators.required],
    observations: [''],
    recommandations: [''],
    dateConsultation: ['', Validators.required],
    duree: [30, [Validators.required, Validators.min(1)]],
  });

  constructor() {
    effect(() => {
      const c = this.consultation();
      const r = this.rdv();
      this.form.patchValue(
        c
          ? { diagnostic: c.diagnostic, observations: c.observations ?? '', recommandations: c.recommandations ?? '', dateConsultation: c.dateConsultation, duree: c.duree }
          : { dateConsultation: r.dateRendezVous },
      );
    });
  }

  protected invalid(name: 'diagnostic' | 'dateConsultation' | 'duree'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  protected submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    const body: ConsultationRequest = {
      rendezVousId: this.rdv().id,
      diagnostic: v.diagnostic.trim(),
      observations: v.observations.trim() || null,
      recommandations: v.recommandations.trim() || null,
      dateConsultation: v.dateConsultation,
      duree: v.duree,
    };
    const existing = this.consultation();
    this.saving.set(true);
    this.error.set(null);
    (existing ? this.api.updateConsultation(existing.id, body) : this.api.createConsultation(body)).subscribe({
      next: (c) => {
        this.saving.set(false);
        this.toast.success(existing ? 'Consultation modifiée.' : 'Consultation enregistrée : le rendez-vous est terminé.');
        this.saved.emit(c);
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.error.set(isApiError(e) ? e : { status: -1, title: 'Erreur', detail: 'Une erreur inattendue est survenue.' });
      },
    });
  }
}
