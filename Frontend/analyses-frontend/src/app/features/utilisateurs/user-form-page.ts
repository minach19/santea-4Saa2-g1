import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { map, startWith } from 'rxjs';
import { UserApi } from '../../core/api/user.api';
import { ROLES, Role, User, UserRequest } from '../../core/api/user.models';
import { ApiError, isApiError } from '../../core/http/api-error';
import { ToastService } from '../../core/ui/toast.service';
import { toIsoDate } from '../../core/util/dates';
import { roleLabel } from '../../core/util/labels';
import { ErrorStateComponent } from '../../shared/ui/error-state';
import { IconComponent } from '../../shared/ui/icon';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { writeErrorMessage } from './user-labels';

/** Création (/nouveau) ou modification (/:id/modifier) d'un utilisateur. Les erreurs de champ du backend sont affichées sous les champs. */
@Component({
  selector: 'app-user-form-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, ErrorStateComponent, IconComponent, PageHeaderComponent],
  templateUrl: './user-form-page.html',
  styles: `
    .user-form { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: var(--s3); align-items: start; }
    .cols-2 { gap: 18px; }
    .field { margin: 0; }
    .badge-card { position: sticky; top: 92px; display: grid; justify-items: center; gap: 10px; padding: 0 22px 22px; overflow: hidden; text-align: center; }
    .cover { display: grid; place-items: start end; justify-self: stretch; height: 96px; margin: 0 -22px; padding: 16px; background: linear-gradient(135deg, #0B2A3C, var(--mod-users)); color: rgba(255, 255, 255, .75); }
    .face { display: grid; place-items: center; width: 84px; height: 84px; margin-top: -52px; border: 4px solid var(--surface); border-radius: 50%; background: linear-gradient(135deg, var(--mod-users), var(--primary)); color: #fff; font-size: 1.6rem; font-weight: 800; }
    .badge-card strong { max-width: 100%; font-size: 1.15rem; overflow-wrap: anywhere; }
    .badge-card ul { display: grid; gap: 8px; justify-self: stretch; margin: 6px 0 8px; padding: 14px 0 0; border-top: 1px solid var(--border); list-style: none; color: var(--muted); font-size: .88rem; text-align: left; }
    .badge-card li { display: flex; align-items: center; gap: 8px; min-width: 0; overflow-wrap: anywhere; }
    .badge-card .btn { justify-self: stretch; }
    .banner { margin: 0; text-align: left; }
    @media (max-width: 1100px) { .user-form { grid-template-columns: 1fr; } .badge-card { position: static; } }
  `,
})
export class UserFormPage {
  /** Paramètre de route :id (absent pour une création). */
  readonly id = input<string>();

  private readonly api = inject(UserApi);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly roles = ROLES;
  protected readonly roleLabel = roleLabel;
  protected readonly maxBirth = toIsoDate(new Date(Date.now() - 86_400_000));
  protected readonly state = signal<'loading' | 'ready' | 'error'>('ready');
  protected readonly loadError = signal<ApiError | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly fieldErrors = signal<Record<string, string>>({});
  protected readonly editing = computed(() => this.id() !== undefined);

  protected readonly form = this.fb.group({
    nom: ['', [Validators.required, Validators.maxLength(50)]],
    prenom: ['', [Validators.required, Validators.maxLength(50)]],
    email: ['', [Validators.required, Validators.email]],
    telephone: ['', Validators.pattern(/^\+?[0-9 ]{8,15}$/)],
    dateNaissance: [''],
    role: ['PATIENT' as Role, Validators.required],
    specialite: [''],
  });

  protected readonly roleIcons: Readonly<Record<Role, string>> = {
    ADMIN: 'shield',
    MEDECIN: 'activity',
    PATIENT: 'user',
    NUTRITIONNISTE: 'leaf',
    COACH: 'dumbbell',
    PHARMACIEN: 'pill',
  };
  protected readonly preview = toSignal(this.form.valueChanges.pipe(startWith(null), map(() => this.form.getRawValue())), { initialValue: this.form.getRawValue() });
  protected readonly initials = computed(() => (this.preview().prenom.trim().charAt(0) + this.preview().nom.trim().charAt(0)).toUpperCase() || '?');
  /** Réservée aux professionnels ; une valeur déjà enregistrée reste visible. */
  protected readonly showSpecialite = computed(() => !['PATIENT', 'ADMIN'].includes(this.preview().role) || !!this.preview().specialite);

  constructor() {
    effect(() => {
      const id = Number(this.id());
      if (this.id() === undefined || !Number.isInteger(id)) return;
      this.state.set('loading');
      this.api.getFull(id).subscribe({
        next: (u) => {
          this.fill(u);
          this.state.set('ready');
        },
        error: (e: unknown) => {
          this.loadError.set(isApiError(e) ? e : { status: -1, title: 'Erreur', detail: 'Une erreur inattendue est survenue.' });
          this.state.set('error');
        },
      });
    });
  }

  protected invalid(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return (c.invalid && (c.touched || c.dirty)) || !!this.fieldErrors()[name];
  }

  protected submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    const body: UserRequest = {
      nom: v.nom.trim(),
      prenom: v.prenom.trim(),
      email: v.email.trim(),
      telephone: v.telephone.trim() || null,
      dateNaissance: v.dateNaissance || null,
      role: v.role,
      specialite: v.specialite.trim() || null,
    };
    const id = Number(this.id());
    this.saving.set(true);
    this.formError.set(null);
    this.fieldErrors.set({});
    (this.editing() ? this.api.update(id, body) : this.api.create(body)).subscribe({
      next: (u) => {
        this.saving.set(false);
        this.toast.success(this.editing() ? 'Utilisateur modifié.' : 'Utilisateur créé.');
        this.router.navigate(['/admin/utilisateurs', u.id]);
      },
      error: (e: unknown) => {
        this.saving.set(false);
        const err = isApiError(e) ? e : null;
        this.fieldErrors.set(err?.fieldErrors ?? {});
        this.formError.set(writeErrorMessage(err));
      },
    });
  }

  protected cancel(): void {
    this.router.navigate(this.editing() ? ['/admin/utilisateurs', this.id()] : ['/admin/utilisateurs']);
  }

  private fill(u: User): void {
    this.form.reset({
      nom: u.nom,
      prenom: u.prenom,
      email: u.email,
      telephone: u.telephone ?? '',
      dateNaissance: u.dateNaissance ?? '',
      role: u.role,
      specialite: u.specialite ?? '',
    });
  }
}
