import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AppointmentApi } from '../../../core/api/appointment.api';
import { RendezVous } from '../../../core/api/rdv.models';
import { ApiError, isApiError } from '../../../core/http/api-error';
import { AuthSession } from '../../../core/session/auth-session';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';
import { RdvFormComponent } from '../ui/rdv-form';

/** Réservation (/nouveau) ou report (/:id/modifier) d'un rendez-vous par le patient connecté. */
@Component({
  selector: 'app-patient-rdv-form-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, EmptyStateComponent, ErrorStateComponent, IconComponent, RdvFormComponent],
  template: `
    <div class="pt-page" style="--acc: var(--mod-rdv)">
      <a class="pt-crumb" routerLink="/patient/rendez-vous"><app-icon name="arrow-left" size="sm" /> Mes rendez-vous</a>
      <header class="pt-page-head rise">
        <h1>{{ id() ? 'Reporter le rendez-vous' : 'Réserver un rendez-vous' }}</h1>
        <p class="pt-lead">{{ id() ? 'Choisissez un nouvel horaire.' : 'Quelques étapes suffisent.' }}</p>
      </header>

      @if (id() && state() === 'loading') {
        <div class="pt-card pt-skel-card" aria-busy="true"><div class="skeleton" style="height:120px"></div></div>
      } @else if (id() && state() === 'error') {
        <app-error-state [error]="error()" title="Impossible de charger ce rendez-vous" (retry)="load()" />
      } @else if (id() && !editable()) {
        <app-empty-state art="search" title="Rendez-vous non modifiable" message="Ce rendez-vous n’est pas à vous, ou ne peut plus être modifié.">
          <a class="btn btn-primary" routerLink="/patient/rendez-vous">Voir mes rendez-vous</a>
        </app-empty-state>
      } @else {
        <app-rdv-form [patientId]="patientId()" [doctorId]="null" [rdv]="rdv()" (saved)="done($event)" (cancelled)="back()" />
      }
    </div>
  `,
})
export class PatientRdvFormPage {
  /** Paramètre de route :id (absent pour une nouvelle réservation). */
  readonly id = input<string>();

  private readonly api = inject(AppointmentApi);
  private readonly session = inject(AuthSession);
  private readonly router = inject(Router);

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly error = signal<ApiError | null>(null);
  protected readonly rdv = signal<RendezVous | null>(null);
  protected readonly patientId = computed(() => String(this.session.user()?.id ?? ''));
  protected readonly editable = computed(() => {
    const r = this.rdv();
    return !!r && r.patientId === this.patientId() && (r.status === 'PENDING' || r.status === 'CONFIRMED');
  });

  constructor() { queueMicrotask(() => this.load()); }

  protected load(): void {
    const id = this.id();
    if (!id) { this.state.set('ready'); return; }
    this.state.set('loading');
    this.api.get(id).subscribe({
      next: (r) => { this.rdv.set(r); this.state.set('ready'); },
      error: (e: unknown) => {
        this.error.set(isApiError(e) ? e : { status: -1, title: 'Erreur', detail: 'Une erreur inattendue est survenue.' });
        this.state.set('error');
      },
    });
  }

  protected done(r: RendezVous): void { this.router.navigate(['/patient/rendez-vous', r.id]); }
  protected back(): void { this.router.navigate(['/patient/rendez-vous']); }
}
