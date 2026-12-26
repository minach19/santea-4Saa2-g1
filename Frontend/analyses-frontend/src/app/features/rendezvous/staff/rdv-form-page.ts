import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AppointmentApi } from '../../../core/api/appointment.api';
import { RendezVous } from '../../../core/api/rdv.models';
import { ApiError, isApiError } from '../../../core/http/api-error';
import { AuthSession } from '../../../core/session/auth-session';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { RdvFormComponent } from '../ui/rdv-form';

/** Création (/nouveau) ou report (/:id/modifier) d'un rendez-vous par le personnel. Un médecin est imposé comme médecin du rendez-vous. */
@Component({
  selector: 'app-rdv-staff-form-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EmptyStateComponent, ErrorStateComponent, PageHeaderComponent, RdvFormComponent],
  template: `
    <div class="page" style="--acc: var(--mod-rdv)">
      <app-page-header [title]="id() ? 'Reporter le rendez-vous' : 'Nouveau rendez-vous'"
        [crumbs]="[{ label: scope() === 'all' ? 'Administration' : 'Médecin' }, { label: 'Rendez-vous', link: base() }, { label: id() ? 'Reporter' : 'Nouveau' }]" />
      @if (id() && state() === 'loading') {
        <div class="card" aria-busy="true"><div class="skeleton" style="height:120px"></div></div>
      } @else if (id() && state() === 'error') {
        <app-error-state [error]="error()" title="Impossible de charger ce rendez-vous" (retry)="load()" />
      } @else if (id() && !editable()) {
        <app-empty-state art="search" title="Rendez-vous non modifiable" message="Ce rendez-vous n’est pas dans votre périmètre ou ne peut plus être modifié." />
      } @else {
        <app-rdv-form [patientId]="null" [doctorId]="doctorId()" [rdv]="rdv()" (saved)="done($event)" (cancelled)="back()" />
      }
    </div>
  `,
})
export class RdvStaffFormPage {
  /** Paramètre de route :id (absent pour une création) et données de route. */
  readonly id = input<string>();
  readonly base = input.required<string>();
  readonly scope = input.required<'all' | 'doctor'>();

  private readonly api = inject(AppointmentApi);
  private readonly session = inject(AuthSession);
  private readonly router = inject(Router);

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly error = signal<ApiError | null>(null);
  protected readonly rdv = signal<RendezVous | null>(null);
  protected readonly doctorId = computed(() => (this.scope() === 'doctor' ? String(this.session.user()?.id ?? '') : null));
  protected readonly editable = computed(() => {
    const r = this.rdv();
    const inScope = this.scope() === 'all' || r?.doctorId === this.doctorId();
    return !!r && inScope && (r.status === 'PENDING' || r.status === 'CONFIRMED');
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

  protected done(r: RendezVous): void { this.router.navigate([this.base(), r.id]); }
  protected back(): void { this.router.navigate([this.base()]); }
}
