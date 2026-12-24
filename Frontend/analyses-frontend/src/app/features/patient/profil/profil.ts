import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { UserProfile } from '../../../core/api/models';
import { UserApi } from '../../../core/api/user.api';
import { ApiError, isApiError } from '../../../core/http/api-error';
import { AuthSession } from '../../../core/session/auth-session';
import { formatDateFr, initials } from '../../../core/util/dates';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { UserAvatarComponent } from '../../../shared/ui/user-avatar';
import { UserCountryComponent } from '../../../shared/ui/user-country';
import { PatientData } from '../data/patient-data';

/** Informations personnelles du patient (lecture seule ; ni rôle ni permissions). */
@Component({
  selector: 'app-patient-profil',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ErrorStateComponent, UserAvatarComponent, UserCountryComponent],
  templateUrl: './profil.html',
})
export class ProfilPage {
  private readonly api = inject(UserApi);
  private readonly session = inject(AuthSession);
  private readonly data = inject(PatientData);
  private readonly router = inject(Router);

  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly error = signal<ApiError | null>(null);
  protected readonly user = signal<UserProfile | null>(null);
  protected readonly initials = computed(() => initials(this.user()?.nom, this.user()?.prenom));
  protected readonly birth = computed(() => {
    const d = this.user()?.dateNaissance;
    return d ? formatDateFr(d) : '—';
  });

  constructor() { this.load(); }

  protected load(): void {
    const patient = this.session.user();
    if (!patient) return;
    this.status.set('loading');
    this.api.get(patient.id).subscribe({
      next: (u) => {
        this.user.set(u);
        this.status.set('ready');
      },
      error: (e: unknown) => {
        this.error.set(isApiError(e) ? e : { status: -1, title: 'Erreur', detail: 'Une erreur inattendue est survenue.' });
        this.status.set('error');
      },
    });
  }

  protected async signOut(): Promise<void> {
    await this.data.endSession();
    await this.router.navigate(['/connexion']);
  }
}
