import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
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

/** Minuscules sans accents : « fievre » trouve « Fièvre ». */
const plain = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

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
    .day { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: var(--s2); }
    .day .field { flex: 0 1 260px; margin: 0; }
    .day .badge { margin-bottom: 10px; }
    .tiles { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
    .tile { margin: 0; padding: 14px 16px; border: 1.5px solid var(--border); border-radius: 18px; background: var(--surface); transition: border-color .2s, box-shadow .2s; }
    .tile:focus-within { border-color: var(--acc); box-shadow: 0 0 0 3px color-mix(in srgb, var(--acc) 22%, transparent); }
    .tile label { display: flex; align-items: center; gap: 8px; color: var(--muted); }
    .tile label app-icon { color: var(--acc); }
    .big { display: flex; align-items: baseline; gap: 8px; }
    .big .input { flex: 1; min-width: 0; height: 44px; min-height: 0; padding: 0; border: 0; background: transparent; box-shadow: none; font-size: 1.75rem; font-weight: 750; letter-spacing: -.02em; }
    .big small { color: var(--muted); font-weight: 600; }
    .grid2 .field { margin: 0; }
    .grid2 { gap: var(--s3); margin-bottom: var(--s3); }
    .save { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2); }
    @media (max-width: 720px) { .tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .sym { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 var(--s2); padding: 0; list-style: none; }
    .sym li { display: inline-flex; align-items: center; gap: 6px; padding: 4px 6px 4px 12px; border-radius: 999px; background: var(--success-bg); color: var(--success-text); font-weight: 600; }
    .sym button { border: 0; background: transparent; color: inherit; display: inline-grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; }
    .sym button:hover { background: color-mix(in srgb, currentColor 18%, transparent); }
    .cat { display: grid; gap: var(--s2); }
    .cat h2 { display: flex; align-items: center; gap: 10px; margin: 0; font-size: 1.15rem; }
    .cat h2 app-icon { color: var(--acc); }
    .cat h3 { margin: 0; font-size: 1rem; }
    .cat p { margin: 0; }
    .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 10px; max-height: 420px; margin: 0; padding: 4px; overflow-y: auto; list-style: none; }
    .cards button { display: grid; align-content: start; gap: 4px; width: 100%; height: 100%; padding: 12px 14px; border: 1.5px solid var(--border); border-radius: 14px; background: var(--surface); color: var(--text); text-align: left; transition: border-color .2s, background-color .2s; }
    .cards button:not(:disabled):hover { border-color: var(--acc); }
    .cards button[aria-pressed='true'] { border-color: var(--acc); background: color-mix(in srgb, var(--acc) 15%, var(--surface)); }
    .cards button:disabled { cursor: not-allowed; }
    .cards strong { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .cards .muted { font-size: .84rem; }
    .add { display: grid; gap: var(--s2); padding: 16px; border-radius: 16px; background: color-mix(in srgb, var(--acc) 8%, var(--surface)); }
    .add .field { margin: 0; }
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
  protected readonly editingSymptom = signal<SymptomeQuotidien | null>(null);

  protected readonly intensites = ['légère', 'modérée', 'forte'];
  protected readonly catalogueError = this.store.catalogueError;
  protected readonly query = signal('');
  /** Symptôme choisi dans le catalogue, en attente de son intensité. */
  protected readonly chosen = signal<Symptome | null>(null);
  protected readonly added = computed(() => new Set((this.journee()?.symptomesQuotidiens ?? []).map((sq) => sq.symptome.id)));
  protected readonly filtered = computed(() => {
    const q = plain(this.query().trim());
    return this.catalogue().filter((s) => !q || plain(`${s.nomSymptome} ${s.description ?? ''}`).includes(q));
  });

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

  /** Réponses rapides : elles remplissent le champ libre, qui reste modifiable. */
  protected readonly quick = {
    humeur: [{ label: 'Bonne', icon: 'smile' }, { label: 'Moyenne', icon: 'meh' }, { label: 'Mauvaise', icon: 'frown' }],
    stress: [{ label: 'Faible', icon: '' }, { label: 'Modéré', icon: '' }, { label: 'Élevé', icon: '' }],
    sommeil: [{ label: '6 h', icon: '' }, { label: '7 h', icon: '' }, { label: '8 h', icon: '' }],
    activite: [{ label: 'Repos', icon: '' }, { label: 'Marche 30 min', icon: '' }, { label: 'Sport 1 h', icon: '' }],
  };

  protected pick(field: 'humeur' | 'stress' | 'sommeil' | 'activitePhysique', value: string): void {
    const c = this.form.controls[field];
    c.setValue(c.value === value ? '' : value);
    c.markAsDirty();
  }

  constructor() {
    effect(() => {
      const j = this.journee();
      const date = this.date();
      untracked(() => {
        this.error.set(null);
        this.editSymptom(null);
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

  /** Reprend un symptôme déjà saisi dans le formulaire ; null revient à l'ajout. */
  protected editSymptom(sq: SymptomeQuotidien | null): void {
    this.editingSymptom.set(sq);
    this.chosen.set(sq?.symptome ?? null);
    this.symptomForm.reset({ symptomeId: sq?.symptome.id ?? 0, intensite: sq?.intensite ?? '' });
  }

  protected choose(s: Symptome): void {
    if (this.chosen()?.id === s.id) { this.editSymptom(null); return; }
    this.editSymptom(null);
    this.chosen.set(s);
    this.symptomForm.controls.symptomeId.setValue(s.id);
  }

  protected reloadCatalogue(): void { this.store.loadCatalogue(true); }

  protected addSymptom(): void {
    const j = this.journee();
    if (!j || this.symptomForm.invalid) return;
    const v = this.symptomForm.getRawValue();
    this.busySymptom.set(true);
    const current = this.editingSymptom();
    const body = {
      userId: this.userId(),
      journeeSanteId: j.id,
      symptomeId: Number(v.symptomeId),
      intensite: textOrNull(v.intensite),
      date: j.date,
    };
    (current ? this.api.updateSymptomeQuotidien(current.id, body) : this.api.addSymptomeToJournee(body)).subscribe({
      next: () => {
        this.busySymptom.set(false);
        this.editSymptom(null);
        this.store.reload();
      },
      error: (e: unknown) => {
        this.busySymptom.set(false);
        this.toast.error(isApiError(e) ? e.detail : current ? 'Modification impossible.' : 'Ajout impossible.');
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
