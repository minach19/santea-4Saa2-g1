import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AppointmentApi } from '../../../core/api/appointment.api';
import { RendezVous, RendezVousRequest } from '../../../core/api/rdv.models';
import { MesPatientsApi } from '../../../core/api/mes-patients.api';
import { UserApi } from '../../../core/api/user.api';
import { Role, User } from '../../../core/api/user.models';
import { ApiError, isApiError } from '../../../core/http/api-error';
import { ToastService } from '../../../core/ui/toast.service';
import { formatDateFr } from '../../../core/util/dates';
import { roleLabel } from '../../../core/util/labels';
import { IconComponent } from '../../../shared/ui/icon';
import { StepperComponent } from '../../../shared/ui/stepper';
import { busySlots, overlaps, toHHmm, toMinutes, tomorrowIso } from '../data/rdv-utils';

type StepKey = 'participants' | 'horaire' | 'motif' | 'recap';
type Kind = 'patient' | 'doctor';

const STEP_LABEL: Readonly<Record<StepKey, string>> = {
  participants: 'Participants',
  horaire: 'Date et heure',
  motif: 'Motif',
  recap: 'Récapitulatif',
};
const KINDS: Readonly<Record<Kind, { label: string; role: Role }>> = {
  patient: { label: 'Patient', role: 'PATIENT' },
  doctor: { label: 'Médecin', role: 'MEDECIN' },
};
const STEP_HELP: Readonly<Record<StepKey, { title: string; text: string }>> = {
  participants: { title: 'Avec qui ?', text: 'Seuls les comptes actifs sont proposés.' },
  horaire: { title: 'Quand ?', text: 'Choisissez une date à partir de demain, puis l’horaire.' },
  motif: { title: 'Pour quelle raison ?', text: 'Quelques mots suffisent pour préparer le rendez-vous.' },
  recap: { title: 'Tout est correct ?', text: 'Vérifiez les informations avant de confirmer.' },
};
export const DURATIONS = [15, 30, 45, 60] as const;

/**
 * Assistant de prise ou de report de rendez-vous. Participants imposés (`patientId`, `doctorId`) ou à vérifier par leur numéro :
 * la liste des médecins demande un jeton, donc on saisit le numéro puis on vérifie le rôle et le statut du compte.
 */
@Component({
  selector: 'app-rdv-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, IconComponent, StepperComponent],
  templateUrl: './rdv-form.html',
  styles: `
    :host { --acc: var(--mod-rdv); display: block; }
    .panel { display: grid; gap: var(--s3); padding: clamp(20px, 3vw, 32px); }
    form { display: grid; gap: var(--s2); min-height: 190px; align-content: start; }
    form .field { margin: 0; }
    .lead h2 { font-size: 1.3rem; }
    .lead p { margin: 4px 0 0; }
    .who { display: grid; gap: var(--s1); }
    .row { display: flex; gap: var(--s1); align-items: flex-end; }
    .row .field { flex: 1; margin: 0; }
    .found { display: flex; align-items: center; gap: var(--s2); padding: var(--s2); border-radius: var(--radius); background: var(--tint); }
    .found > div { flex: 1; }
    .found p { margin: 0; }
    .found app-icon { color: var(--success-text); }
    .chips { display: flex; flex-wrap: wrap; gap: 8px; }
    .chip:disabled { opacity: .5; }
    .chip:hover:not(:disabled) { border-color: var(--acc); }
    .chip { min-height: 40px; padding: 0 16px; font-size: .92rem; color: var(--text); border-radius: 999px; border: 1px solid var(--border); background: var(--surface); font-weight: 600; }
    .chip[aria-pressed='true'] { background: var(--info-bg); color: var(--info-text); border-color: transparent; }
    .busy { margin: 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 6px; }
    .busy li { padding: 2px 10px; border-radius: 999px; background: var(--surface-2); font-size: .85rem; }
    .grid3 { display: grid; gap: var(--s2); grid-template-columns: repeat(3, minmax(0, 1fr)); }
    @media (max-width: 640px) { .grid3 { grid-template-columns: 1fr; } .row { flex-direction: column; align-items: stretch; } }
    dl { display: grid; gap: 12px var(--s3); grid-template-columns: max-content 1fr; margin: 0; padding: var(--s3); border-radius: var(--radius); background: var(--surface-2); }
    dt { color: var(--muted); }
    dd { margin: 0; font-weight: 600; }
    .actions { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding-top: var(--s3); border-top: 1px solid var(--border); }
    .left { display: flex; gap: 12px; }
  `,
})
export class RdvFormComponent {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly api = inject(AppointmentApi);
  private readonly users = inject(UserApi);
  private readonly mesPatients = inject(MesPatientsApi);
  private readonly toast = inject(ToastService);

  /** Rendez-vous à reporter (mode modification). */
  readonly rdv = input<RendezVous | null>(null);
  readonly patientId = input<string | null>(null);
  readonly doctorId = input<string | null>(null);
  readonly saved = output<RendezVous>();
  readonly cancelled = output<void>();

  protected readonly form = this.fb.group({
    patientId: [''],
    doctorId: [''],
    date: ['', Validators.required],
    debut: ['', Validators.required],
    fin: ['', Validators.required],
    motif: ['', [Validators.required, Validators.maxLength(300)]],
  });
  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  protected readonly durations = DURATIONS;
  protected readonly minDate = tomorrowIso();
  protected readonly stepIndex = signal(0);
  protected readonly verified = signal<Record<Kind, User | null>>({ patient: null, doctor: null });
  protected readonly checking = signal<Kind | null>(null);
  protected readonly checkError = signal<Record<Kind, string | null>>({ patient: null, doctor: null });
  protected readonly doctorRdv = signal<RendezVous[]>([]);
  private readonly requested = new Set<Kind>();
  protected readonly saving = signal(false);
  protected readonly error = signal<ApiError | null>(null);

  /** Champs de participant à saisir (les autres sont imposés par la page). */
  protected readonly kinds = computed(() =>
    (['patient', 'doctor'] as const)
      .filter((k) => (k === 'patient' ? this.patientId() : this.doctorId()) === null && !this.rdv())
      .map((k) => ({ kind: k, ...KINDS[k] })),
  );
  protected readonly stepKeys = computed<StepKey[]>(() => [...(this.kinds().length ? (['participants'] as const) : []), 'horaire', 'motif', 'recap']);
  protected readonly stepLabels = computed(() => this.stepKeys().map((k) => STEP_LABEL[k]));
  protected readonly step = computed(() => this.stepKeys()[Math.min(this.stepIndex(), this.stepKeys().length - 1)]);
  protected readonly stepHelp = computed(() => STEP_HELP[this.step()]);
  protected readonly isLast = computed(() => this.stepIndex() === this.stepKeys().length - 1);

  protected readonly editing = computed(() => this.rdv() !== null);
  protected readonly effectivePatient = computed(() => this.rdv()?.patientId ?? this.patientId() ?? this.value().patientId ?? '');
  protected readonly effectiveDoctor = computed(() => this.rdv()?.doctorId ?? this.doctorId() ?? this.value().doctorId ?? '');

  protected readonly patientName = computed(() => this.label(this.verified().patient, this.effectivePatient()));
  protected readonly doctorName = computed(() => this.label(this.verified().doctor, this.effectiveDoctor()));

  protected readonly busy = computed(() => {
    const date = this.value().date;
    return date ? busySlots(this.doctorRdv(), date, this.rdv()?.id) : [];
  });
  protected readonly timeError = computed<string | null>(() => {
    const { date, debut, fin } = this.value();
    if (!date || !debut || !fin) return null;
    if (date < this.minDate) return 'Choisissez une date à partir de demain.';
    if (toMinutes(fin) <= toMinutes(debut)) return 'L’heure de fin doit être après l’heure de début.';
    if (this.busy().some((b) => overlaps(debut, fin, b.debut, b.fin))) return 'Ce créneau chevauche un rendez-vous déjà pris par ce médecin.';
    return null;
  });
  protected readonly canNext = computed(() => {
    switch (this.step()) {
      case 'participants': return this.kinds().every((k) => this.verified()[k.kind] !== null);
      case 'horaire': return !!(this.value().date && this.value().debut && this.value().fin) && this.timeError() === null;
      case 'motif': return (this.value().motif ?? '').trim().length > 0 && (this.value().motif ?? '').length <= 300;
      default: return true;
    }
  });
  protected readonly duration = computed(() => {
    const { debut, fin } = this.value();
    return debut && fin ? toMinutes(fin) - toMinutes(debut) : null;
  });
  /** Comptes proposés par rôle ; null tant que la liste n'est pas disponible (on saisit alors le numéro). */
  protected readonly choices = signal<Record<Kind, User[] | null>>({ patient: null, doctor: null });
  protected readonly summary = computed(() => {
    const v = this.value();
    return { date: v.date ? formatDateFr(v.date) : '', debut: v.debut, fin: v.fin, motif: v.motif };
  });

  constructor() {
    effect(() => {
      const r = this.rdv();
      if (r) this.form.patchValue({ date: r.dateRendezVous, debut: r.heureDebut, fin: r.heureFin, motif: r.motif });
    });
    // Rendez-vous du médecin choisi : sert à afficher ses créneaux déjà pris
    effect(() => {
      const id = this.effectiveDoctor();
      if (/^\d+$/.test(id)) this.api.byDoctor(Number(id)).subscribe({ next: (l) => this.doctorRdv.set(l), error: () => this.doctorRdv.set([]) });
      else this.doctorRdv.set([]);
    });
    effect(() => {
      for (const { kind, role } of this.kinds()) {
        if (this.requested.has(kind)) continue;
        this.requested.add(kind);
        // Seul un médecin choisit un patient, parmi les siens
        (kind === 'patient' ? this.mesPatients.list() : this.users.list(role)).subscribe({
          next: (l) => this.choices.update((c) => ({ ...c, [kind]: l.filter((u) => u.statut === 'ACTIF') })),
          error: () => undefined,
        });
      }
    });
    // Noms des participants imposés
    effect(() => {
      for (const [kind, id] of [['patient', this.patientId()], ['doctor', this.doctorId()]] as const) {
        if (id && /^\d+$/.test(id)) this.users.getFull(Number(id)).subscribe({ next: (u) => this.verified.update((v) => ({ ...v, [kind]: u })), error: () => undefined });
      }
    });
  }

  protected choose(kind: Kind, id: string): void {
    (kind === 'patient' ? this.form.controls.patientId : this.form.controls.doctorId).setValue(id);
    this.verified.update((v) => ({ ...v, [kind]: this.choices()[kind]?.find((u) => String(u.id) === id) ?? null }));
  }

  protected verify(kind: Kind): void {
    const raw = (kind === 'patient' ? this.form.controls.patientId : this.form.controls.doctorId).value.trim();
    this.setCheckError(kind, null);
    this.verified.update((v) => ({ ...v, [kind]: null }));
    if (!/^\d+$/.test(raw)) { this.setCheckError(kind, 'Saisissez un numéro (nombre entier).'); return; }
    this.checking.set(kind);
    this.users.getFull(Number(raw)).subscribe({
      next: (u) => {
        this.checking.set(null);
        if (u.role !== KINDS[kind].role) this.setCheckError(kind, `Ce numéro correspond à un compte « ${roleLabel(u.role)} », pas à un ${KINDS[kind].label.toLowerCase()}.`);
        else if (u.statut !== 'ACTIF') this.setCheckError(kind, 'Ce compte est suspendu.');
        else this.verified.update((v) => ({ ...v, [kind]: u }));
      },
      error: (e: unknown) => {
        this.checking.set(null);
        this.setCheckError(kind, isApiError(e) && e.status === 404 ? 'Aucun utilisateur ne porte ce numéro.' : isApiError(e) ? e.detail : 'Vérification impossible.');
      },
    });
  }

  protected setDuration(minutes: number): void {
    const debut = this.form.controls.debut.value;
    if (debut) this.form.controls.fin.setValue(toHHmm(toMinutes(debut) + minutes));
  }

  protected next(): void {
    if (this.canNext() && !this.isLast()) this.stepIndex.update((i) => i + 1);
  }

  protected back(): void {
    this.stepIndex.update((i) => Math.max(0, i - 1));
  }

  protected submit(): void {
    const v = this.form.getRawValue();
    const body: RendezVousRequest = {
      patientId: this.effectivePatient(),
      doctorId: this.effectiveDoctor(),
      dateRendezVous: v.date,
      heureDebut: v.debut,
      heureFin: v.fin,
      motif: v.motif.trim(),
    };
    this.saving.set(true);
    this.error.set(null);
    const r = this.rdv();
    (r ? this.api.update(r.id, body) : this.api.create(body)).subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.toast.success(r ? 'Rendez-vous modifié.' : 'Rendez-vous enregistré.');
        this.saved.emit(saved);
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.error.set(isApiError(e) ? e : { status: -1, title: 'Erreur', detail: 'Une erreur inattendue est survenue.' });
      },
    });
  }

  private label(u: User | null, id: string): string {
    return u ? `${u.prenom} ${u.nom}` : `n°${id}`;
  }

  private setCheckError(kind: Kind, msg: string | null): void {
    this.checkError.update((c) => ({ ...c, [kind]: msg }));
  }
}
