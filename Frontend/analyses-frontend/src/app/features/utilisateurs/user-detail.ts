import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { UserApi } from '../../core/api/user.api';
import { User } from '../../core/api/user.models';
import { ApiError, isApiError } from '../../core/http/api-error';
import { ConfirmService } from '../../core/ui/confirm.service';
import { ToastService } from '../../core/ui/toast.service';
import { formatDateFr } from '../../core/util/dates';
import { roleLabel, statutClass, statutLabel } from '../../core/util/labels';
import { ErrorStateComponent } from '../../shared/ui/error-state';
import { IconComponent } from '../../shared/ui/icon';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { UserAvatarComponent } from '../../shared/ui/user-avatar';
import { UserCountryComponent } from '../../shared/ui/user-country';
import { ROLE_TONE, writeErrorMessage } from './user-labels';
import { UserSuiviComponent } from './user-suivi';

/** Fiche d'un utilisateur (administration). GET /api/users/{id} est ouvert ; suspendre, modifier et supprimer demandent le rôle ADMIN. */
@Component({
  selector: 'app-user-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, ErrorStateComponent, IconComponent, PageHeaderComponent, UserAvatarComponent, UserCountryComponent, UserSuiviComponent],
  templateUrl: './user-detail.html',
})
export class UserDetailPage {
  /** Paramètre de route :id. */
  readonly id = input.required<string>();

  private readonly api = inject(UserApi);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly error = signal<ApiError | null>(null);
  protected readonly user = signal<User | null>(null);
  protected readonly busy = signal(false);

  protected readonly roleLabel = roleLabel;
  protected readonly statutLabel = statutLabel;
  protected readonly statutClass = statutClass;
  protected readonly roleTone = ROLE_TONE;
  protected readonly formatDate = formatDateFr;
  protected readonly isPatient = computed(() => this.user()?.role === 'PATIENT');

  constructor() {
    effect(() => {
      const n = Number(this.id());
      this.load(n);
    });
  }

  protected load(n = Number(this.id())): void {
    this.state.set('loading');
    this.api.getFull(n).subscribe({
      next: (u) => {
        this.user.set(u);
        this.state.set('ready');
      },
      error: (e: unknown) => {
        this.error.set(isApiError(e) ? e : { status: -1, title: 'Erreur', detail: 'Une erreur inattendue est survenue.' });
        this.state.set('error');
      },
    });
  }

  protected toggleStatus(): void {
    const u = this.user();
    if (!u) return;
    const next = u.statut === 'ACTIF' ? 'SUSPENDU' : 'ACTIF';
    this.busy.set(true);
    this.api.setStatus(u, next).subscribe({
      next: (updated) => {
        this.busy.set(false);
        this.user.set(updated);
        this.toast.success(next === 'SUSPENDU' ? 'Compte suspendu.' : 'Compte réactivé.');
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.toast.error(writeErrorMessage(isApiError(e) ? e : null));
      },
    });
  }

  protected async remove(): Promise<void> {
    const u = this.user();
    if (!u) return;
    const ok = await this.confirm.ask({
      title: 'Supprimer cet utilisateur ?',
      message: `${u.prenom} ${u.nom} sera supprimé définitivement. Le service refuse la suppression si des rendez-vous sont en cours.`,
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (!ok) return;
    this.busy.set(true);
    this.api.delete(u.id).subscribe({
      next: () => {
        this.toast.success('Utilisateur supprimé.');
        this.router.navigate(['/admin/utilisateurs']);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.toast.error(writeErrorMessage(isApiError(e) ? e : null));
      },
    });
  }
}
