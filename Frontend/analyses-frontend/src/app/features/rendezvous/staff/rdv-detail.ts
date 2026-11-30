import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AppointmentApi } from '../../../core/api/appointment.api';
import { RendezVousDetails } from '../../../core/api/rdv.models';
import { ApiError, isApiError } from '../../../core/http/api-error';
import { AuthSession } from '../../../core/session/auth-session';
import { ConfirmService } from '../../../core/ui/confirm.service';
import { ToastService } from '../../../core/ui/toast.service';
import { formatDateFr } from '../../../core/util/dates';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { UserDirectory } from '../data/user-directory';
import { ConsultationFormComponent } from '../ui/consultation-form';
import { RdvStatusComponent } from '../ui/rdv-status';

/** Détail d'un rendez-vous côté personnel : actions de statut, report, suppression (admin), consultation. */
@Component({
  selector: 'app-rdv-staff-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink, EmptyStateComponent, ErrorStateComponent, IconComponent, PageHeaderComponent, RdvStatusComponent,
    ConsultationFormComponent,
  ],
  templateUrl: './rdv-detail.html',
})
export class RdvStaffDetailPage {
  /** Paramètre de route :id et données de route. */
  readonly id = input.required<string>();
  readonly base = input.required<string>();
  readonly scope = input.required<'all' | 'doctor'>();

  private readonly api = inject(AppointmentApi);
  private readonly session = inject(AuthSession);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  protected readonly dir = inject(UserDirectory);

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly error = signal<ApiError | null>(null);
  protected readonly details = signal<RendezVousDetails | null>(null);
  protected readonly busy = signal(false);
  protected readonly editingConsultation = signal(false);
  protected readonly formatDate = formatDateFr;

  /** Un médecin ne voit que ses propres rendez-vous. */
  protected readonly rdv = computed(() => {
    const d = this.details();
    if (!d) return null;
    return this.scope() === 'doctor' && d.rendezVous.doctorId !== String(this.session.user()?.id) ? null : d.rendezVous;
  });
  protected readonly consultation = computed(() => this.details()?.consultation ?? null);
  protected readonly isAdmin = computed(() => this.scope() === 'all');
  protected readonly canConsult = computed(() => this.rdv()?.status === 'CONFIRMED' && !this.consultation());
  protected readonly crumbs = computed(() => [
    { label: this.isAdmin() ? 'Administration' : 'Médecin' },
    { label: 'Rendez-vous', link: this.base() },
    { label: 'Détail' },
  ]);

  constructor() { queueMicrotask(() => this.load()); }

  protected load(): void {
    this.state.set('loading');
    this.api.detailsChecked(this.id()).subscribe({
      next: (d) => {
        this.details.set(d);
        this.dir.ensure([d.rendezVous.patientId, d.rendezVous.doctorId]);
        this.state.set('ready');
      },
      error: (e: unknown) => {
        this.error.set(isApiError(e) ? e : { status: -1, title: 'Erreur', detail: 'Une erreur inattendue est survenue.' });
        this.state.set('error');
      },
    });
  }

  protected doConfirm(): void {
    this.run(() => this.api.confirm(this.id()), 'Rendez-vous confirmé.');
  }

  protected async doCancel(): Promise<void> {
    const r = this.rdv();
    if (!r) return;
    const ok = await this.confirm.ask({
      title: 'Annuler ce rendez-vous ?',
      message: `Le rendez-vous du ${formatDateFr(r.dateRendezVous)} à ${r.heureDebut} sera annulé.`,
      confirmLabel: 'Annuler le rendez-vous',
      danger: true,
    });
    if (ok) this.run(() => this.api.cancel(r.id), 'Rendez-vous annulé.');
  }

  protected async doDelete(): Promise<void> {
    const r = this.rdv();
    if (!r) return;
    const ok = await this.confirm.ask({
      title: 'Supprimer ce rendez-vous ?',
      message: 'Il sera supprimé définitivement. Cette action est irréversible.',
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (!ok) return;
    this.busy.set(true);
    this.api.delete(r.id).subscribe({
      next: () => {
        this.toast.success('Rendez-vous supprimé.');
        this.router.navigate([this.base()]);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.toast.error(isApiError(e) ? e.detail : 'Suppression impossible.');
      },
    });
  }

  protected consultDate(value: string): string {
    return /^\d{4}-\d{2}-\d{2}$/.test(value) ? formatDateFr(value) : value;
  }

  protected consultationSaved(): void {
    this.editingConsultation.set(false);
    this.load();
  }

  private run(call: () => ReturnType<AppointmentApi['confirm']>, message: string): void {
    this.busy.set(true);
    call().subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.success(message);
        this.load();
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.toast.error(isApiError(e) ? e.detail : 'Action impossible.');
      },
    });
  }
}
