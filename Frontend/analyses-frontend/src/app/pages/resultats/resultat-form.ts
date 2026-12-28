import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Subject, catchError, debounceTime, distinctUntilChanged, map, of, switchMap } from 'rxjs';
import { Analyse, ResultatAnalyse, UserProfile } from '../../core/api/models';
import { User } from '../../core/api/user.models';
import { ResultatApi } from '../../core/api/resultat.api';
import { MesPatientsApi } from '../../core/api/mes-patients.api';
import { UserApi } from '../../core/api/user.api';
import { ApiError } from '../../core/http/api-error';
import { toIsoDate, initials } from '../../core/util/dates';
import { roleLabel } from '../../core/util/labels';
import { IconComponent } from '../../shared/ui/icon';
import { SlideOverComponent } from '../../shared/ui/slide-over';

type Lookup =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'found'; user: UserProfile }
  | { state: 'notfound' }
  | { state: 'unavailable' };

@Component({
  selector: 'app-resultat-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, SlideOverComponent, IconComponent],
  template: `
    <app-slide-over [title]="resultat() ? 'Modifier le résultat' : 'Nouveau résultat'"
                    [subtitle]="resultat() ? 'Seuls la valeur, la date et le commentaire sont modifiables' : 'Enregistrer un résultat pour un patient'"
                    (closed)="closed.emit()">
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        @if (formError()) {
          <div class="banner danger" role="alert"><app-icon name="alert" size="sm" /> <span>{{ formError() }}</span></div>
        }

        <div class="field">
          <label for="rf-analyse">Analyse *</label>
          <select id="rf-analyse" class="select" formControlName="analyseId" data-autofocus
                  [class.invalid]="invalid(form.controls.analyseId)" [attr.aria-invalid]="invalid(form.controls.analyseId)">
            <option [ngValue]="null" disabled>Choisir une analyse…</option>
            @for (a of analyses(); track a.id) { <option [ngValue]="a.id">{{ a.nom }} ({{ a.unite }})</option> }
          </select>
          <span class="err" [hidden]="!invalid(form.controls.analyseId)"><app-icon name="alert" size="sm" /> {{ message(form.controls.analyseId) }}</span>
        </div>

        <div class="field">
          <label for="rf-user">N° du patient *</label>
          <input id="rf-user" class="input num" type="number" min="1" step="1" inputmode="numeric" formControlName="userId"
                 placeholder="Choisir parmi vos patients" list="rf-patients" [class.invalid]="invalid(form.controls.userId)" [attr.aria-invalid]="invalid(form.controls.userId)"
                 aria-describedby="rf-user-hint" />
          <datalist id="rf-patients">
            @for (p of patients(); track p.id) { <option [value]="p.id">{{ p.prenom }} {{ p.nom }}</option> }
          </datalist>
          <div id="rf-user-hint" class="lookup" aria-live="polite">
            @switch (lookup().state) {
              @case ('loading') { <span class="muted">Recherche du patient…</span> }
              @case ('found') {
                <span class="found">
                  <span class="avatar sm">{{ ini() }}</span>
                  <span><strong>{{ name() }}</strong> <span class="muted">· {{ role() }}</span></span>
                </span>
              }
              @case ('notfound') { <span class="notfound"><app-icon name="alert" size="sm" /> Ce patient n’est pas dans votre liste</span> }
              @case ('unavailable') { <span class="muted">Vérification indisponible : l'identifiant sera validé à l'enregistrement.</span> }
            }
          </div>
          <span class="err" [hidden]="!invalid(form.controls.userId)"><app-icon name="alert" size="sm" /> {{ message(form.controls.userId) }}</span>
        </div>

        <div class="two">
          <div class="field">
            <label for="rf-valeur">Valeur *</label>
            <input id="rf-valeur" class="input num" type="number" step="any" formControlName="valeur" placeholder="Ex. 0,95"
                   [class.invalid]="invalid(form.controls.valeur)" [attr.aria-invalid]="invalid(form.controls.valeur)" />
            <span class="hint">{{ unite() ? 'Unité : ' + unite() : 'Unité selon l’analyse choisie' }}</span>
            <span class="err" [hidden]="!invalid(form.controls.valeur)"><app-icon name="alert" size="sm" /> {{ message(form.controls.valeur) }}</span>
          </div>
          <div class="field">
            <label for="rf-date">Date du résultat *</label>
            <input id="rf-date" class="input num" type="date" formControlName="dateResultat"
                   [class.invalid]="invalid(form.controls.dateResultat)" [attr.aria-invalid]="invalid(form.controls.dateResultat)" />
            <span class="err" [hidden]="!invalid(form.controls.dateResultat)"><app-icon name="alert" size="sm" /> {{ message(form.controls.dateResultat) }}</span>
          </div>
        </div>

        <div class="field">
          <label for="rf-com">Commentaire</label>
          <textarea id="rf-com" class="textarea" formControlName="commentaire" placeholder="Votre observation (facultatif)"></textarea>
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
  styles: `
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    @media (max-width: 480px) { .two { grid-template-columns: 1fr; } }
    .lookup { min-height: 24px; font-size: .88rem; }
    .found { display: inline-flex; align-items: center; gap: 8px; color: var(--success-text); }
    .found strong { color: var(--text); }
    .notfound { display: inline-flex; align-items: center; gap: 6px; color: var(--danger-text); font-weight: 600; }
  `,
})
export class ResultatFormComponent implements OnInit {
  /** Résultat à modifier ; null = création. */
  readonly resultat = input<ResultatAnalyse | null>(null);
  readonly analyses = input.required<Analyse[]>();
  readonly presetUserId = input<number | null>(null);
  readonly presetAnalyseId = input<number | null>(null);
  readonly saved = output<ResultatAnalyse>();
  readonly closed = output<void>();

  private readonly api = inject(ResultatApi);
  private readonly userApi = inject(UserApi);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  private readonly mesPatients = inject(MesPatientsApi);
  protected readonly patients = signal<User[]>([]);

  protected readonly saving = signal(false);
  protected readonly formError = signal('');
  protected readonly lookup = signal<Lookup>({ state: 'idle' });

  protected readonly form = this.fb.group({
    analyseId: this.fb.control<number | null>(null, Validators.required),
    userId: this.fb.control<number | null>(null, [Validators.required, Validators.min(1)]),
    valeur: this.fb.control<number | null>(null, Validators.required),
    dateResultat: this.fb.control(toIsoDate(new Date()), Validators.required),
    commentaire: this.fb.control(''),
  });

  private readonly ids = new Subject<number | null>();

  constructor() {
    this.ids
      .pipe(
        debounceTime(400),
        distinctUntilChanged(),
        switchMap((id) => {
          if (id == null || !Number.isInteger(id) || id < 1) return of<Lookup>({ state: 'idle' });
          this.lookup.set({ state: 'loading' });
          const user$ = this.resultat() ? this.userApi.get(id) : this.mesPatients.get(id);
          return user$.pipe(
            map((user): Lookup => ({ state: 'found', user })),
            // 404 = introuvable, 403 = suivi par un autre médecin ; toute autre erreur = on dégrade en silence (le backend valide à l'enregistrement)
            catchError((e: ApiError) => of<Lookup>({ state: e.status === 404 || e.status === 403 ? 'notfound' : 'unavailable' })),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((l) => this.lookup.set(l));
    this.form.controls.userId.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((v) => this.ids.next(v));
  }

  ngOnInit(): void {
    const r = this.resultat();
    if (r) {
      this.form.patchValue({ analyseId: r.analyse.id, userId: r.userId, valeur: r.valeur, dateResultat: r.dateResultat, commentaire: r.commentaire ?? '' });
      this.form.controls.analyseId.disable();
      this.form.controls.userId.disable();
      this.ids.next(r.userId);
    } else {
      this.mesPatients.list().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: (l) => this.patients.set(l), error: () => undefined });
      const u = this.presetUserId();
      const a = this.presetAnalyseId();
      if (a != null) this.form.controls.analyseId.setValue(a);
      if (u != null) this.form.controls.userId.setValue(u);
    }
  }

  protected unite(): string {
    const id = this.form.controls.analyseId.value;
    return this.analyses().find((a) => a.id === id)?.unite ?? '';
  }
  protected name(): string { const l = this.lookup(); return l.state === 'found' ? `${l.user.prenom} ${l.user.nom}` : ''; }
  protected role(): string { const l = this.lookup(); return l.state === 'found' ? roleLabel(l.user.role) : ''; }
  protected ini(): string { const l = this.lookup(); return l.state === 'found' ? initials(l.user.nom, l.user.prenom) : ''; }

  protected invalid(c: AbstractControl): boolean { return c.invalid && (c.touched || c.dirty); }

  protected message(c: AbstractControl): string {
    if (c.errors?.['server']) return c.errors['server'];
    if (c.errors?.['required']) return 'Ce champ est obligatoire.';
    if (c.errors?.['min']) return 'Saisissez un identifiant valide (≥ 1).';
    return 'Valeur invalide.';
  }

  protected submit(): void {
    this.formError.set('');
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    const commentaire = v.commentaire.trim() || null;
    const current = this.resultat();
    this.saving.set(true);
    const req = current
      ? this.api.update(current.id, { valeur: v.valeur!, dateResultat: v.dateResultat, commentaire })
      : this.api.create({ valeur: v.valeur!, dateResultat: v.dateResultat, commentaire, userId: v.userId!, analyseId: v.analyseId! });
    req.subscribe({
      next: (r) => { this.saving.set(false); this.saved.emit(r); },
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
