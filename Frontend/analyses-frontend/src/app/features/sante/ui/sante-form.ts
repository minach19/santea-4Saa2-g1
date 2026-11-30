import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { SanteQuotidienneApi } from '../../../core/api/sante-quotidienne.api';
import { JourneeSante, JourneeSanteRequest, Symptome, SymptomeQuotidien } from '../../../core/api/sante.models';
import { ApiError, isApiError } from '../../../core/http/api-error';
import { ConfirmService } from '../../../core/ui/confirm.service';
import { ToastService } from '../../../core/ui/toast.service';
import { toIsoDate } from '../../../core/util/dates';
import { IconComponent } from '../../../shared/ui/icon';
import { SanteStore } from '../data/sante-store';
import { textOrNull } from '../data/sante-utils';

const num = (): FormControl<number | null> => new FormControl<number | null>(null, [Validators.min(0)]);

/**
 * Saisie d'une journée de santé (création ou modification de la journée choisie) et de ses symptômes.
 * Les champs texte sont libres : le backend n'impose aucun format. L'IMC est calculé de façon asynchrone par le backend.
 */
@Component({
  selector: 'app-sante-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, IconComponent],
  templateUrl: './sante-form.html',
  styles: `
    :host { --acc: var(--mod-sante); display: block; }
    .grid3 { display: grid; gap: var(--s2); grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .grid2 { display: grid; gap: var(--s2); grid-template-columns: repeat(2, minmax(0, 1fr)); }
    @media (max-width: 720px) { .grid3, .grid2 { grid-template-columns: 1fr; } }
    fieldset { border: 0; margin: 0; padding: 0; display: grid; gap: var(--s2); }
    legend { font-weight: 650; font-size: 1.05rem; margin-bottom: var(--s1); padding: 0; }
    .sym { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 var(--s2); padding: 0; list-style: none; }
    .sym li { display: inline-flex; align-items: center; gap: 6px; padding: 4px 6px 4px 12px; border-radius: 999px; background: var(--success-bg); color: var(--success-text); font-weight: 600; }
    .sym button { border: 0; background: transparent; color: inherit; display: inline-grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; }
    .sym button:hover { background: color-mix(in srgb, currentColor 18%, transparent); }
    .add { display: grid; gap: var(--s1); grid-template-columns: 2fr 1.4fr auto; align-items: end; }
    .add .field { margin: 0; }
    @media (max-width: 720px) { .add { grid-template-columns: 1fr; } }
  `,
})
export class SanteFormComponent {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly api = inject(SanteQuotidienneApi);
  private readonly store = inject(SanteStore);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  readonly userId = input.required<number>();
  /** Jour affiché (AAAA-MM-JJ). */
  readonly date = input.required<string>();
  /** Journée déjà enregistrée pour ce jour, si elle existe. */
  readonly journee = input<JourneeSante | null>(null);
  readonly catalogue = input<Symptome[]>([]);
  readonly dateChange = output<string>();
  readonly saved = output<void>();

  protected readonly maxDate = toIsoDate(new Date());
  protected readonly saving = signal(false);
  protected readonly error = signal<ApiError | null>(null);
  protected readonly busySymptom = signal(false);

  protected readonly form = this.fb.group({
    date: ['', Validators.required],
    poids: num(),
    taille: num(),
    tensionSystolique: num(),
    tensionDiastolique: num(),
    eauBue: num(),
    calories: num(),
    sommeil: [''],
    activitePhysique: [''],
    stress: [''],
    humeur: [''],
    alimentation: [''],
  });
  protected readonly symptomForm = this.fb.group({
    symptomeId: [0, Validators.min(1)],
    intensite: [''],
  });

  constructor() {
    effect(() => {
      const j = this.journee();
      const date = this.date();
      untracked(() => {
        this.error.set(null);
        this.form.reset({
          date,
          poids: j?.poids ?? null,
          taille: j?.taille ?? null,
          tensionSystolique: j?.tensionSystolique ?? null,
          tensionDiastolique: j?.tensionDiastolique ?? null,
          eauBue: j?.eauBue ?? null,
          calories: j?.calories ?? null,
          sommeil: j?.sommeil ?? '',
          activitePhysique: j?.activitePhysique ?? '',
          stress: j?.stress ?? '',
          humeur: j?.humeur ?? '',
          alimentation: j?.alimentation ?? '',
        });
      });
    });
  }

  protected onDateChange(value: string): void {
    if (value && value !== this.date()) this.dateChange.emit(value);
  }

  protected submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    const body: JourneeSanteRequest = {
      userId: this.userId(),
      date: v.date,
      poids: v.poids,
      taille: v.taille,
      tensionSystolique: v.tensionSystolique,
      tensionDiastolique: v.tensionDiastolique,
      eauBue: v.eauBue,
      calories: v.calories,
      sommeil: textOrNull(v.sommeil),
      activitePhysique: textOrNull(v.activitePhysique),
      stress: textOrNull(v.stress),
      humeur: textOrNull(v.humeur),
      alimentation: textOrNull(v.alimentation),
    };
    const existing = this.journee();
    this.saving.set(true);
    this.error.set(null);
    (existing ? this.api.updateJournee(existing.id, body) : this.api.createJournee(body)).subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.success(existing ? 'Journée mise à jour.' : 'Journée enregistrée.');
        this.store.reload();
        this.saved.emit();
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.error.set(isApiError(e) ? e : { status: -1, title: 'Erreur', detail: 'Une erreur inattendue est survenue.' });
      },
    });
  }

  protected addSymptom(): void {
    const j = this.journee();
    if (!j || this.symptomForm.invalid) return;
    const v = this.symptomForm.getRawValue();
    this.busySymptom.set(true);
    this.api.addSymptomeToJournee({
      userId: this.userId(),
      journeeSanteId: j.id,
      symptomeId: Number(v.symptomeId),
      intensite: textOrNull(v.intensite),
      date: j.date,
    }).subscribe({
      next: () => {
        this.busySymptom.set(false);
        this.symptomForm.reset({ symptomeId: 0, intensite: '' });
        this.store.reload();
      },
      error: (e: unknown) => {
        this.busySymptom.set(false);
        this.toast.error(isApiError(e) ? e.detail : 'Ajout impossible.');
      },
    });
  }

  protected async removeSymptom(sq: SymptomeQuotidien): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Retirer ce symptôme ?',
      message: `« ${sq.symptome.nomSymptome} » sera retiré de cette journée.`,
      confirmLabel: 'Retirer',
      danger: true,
    });
    if (!ok) return;
    this.busySymptom.set(true);
    this.api.deleteSymptomeQuotidien(sq.id).subscribe({
      next: () => {
        this.busySymptom.set(false);
        this.store.reload();
      },
      error: (e: unknown) => {
        this.busySymptom.set(false);
        this.toast.error(isApiError(e) ? e.detail : 'Suppression impossible.');
      },
    });
  }
}
