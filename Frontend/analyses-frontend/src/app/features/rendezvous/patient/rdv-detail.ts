import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AppointmentApi } from '../../../core/api/appointment.api';
import { RendezVousDetails } from '../../../core/api/rdv.models';
import { ApiError, isApiError } from '../../../core/http/api-error';
import { AuthSession } from '../../../core/session/auth-session';
import { ConfirmService } from '../../../core/ui/confirm.service';
import { ToastService } from '../../../core/ui/toast.service';
import { formatDateFr, toIsoDate } from '../../../core/util/dates';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';
import { LogoComponent } from '../../../shared/ui/logo';
import { googleCalendarUrl, isUpcoming } from '../data/rdv-utils';
import { UserDirectory } from '../data/user-directory';
import { RdvStatusComponent } from '../ui/rdv-status';

/** Détail d'un rendez-vous du patient connecté, avec sa consultation si elle existe ; imprimable. */
@Component({
  selector: 'app-patient-rdv-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, EmptyStateComponent, ErrorStateComponent, IconComponent, LogoComponent, RdvStatusComponent],
  templateUrl: './rdv-detail.html',
})
export class PatientRdvDetailPage {
  /** Paramètre de route :id. */
  readonly id = input.required<string>();

  private readonly api = inject(AppointmentApi);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  protected readonly session = inject(AuthSession);
  protected readonly dir = inject(UserDirectory);

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly error = signal<ApiError | null>(null);
  protected readonly details = signal<RendezVousDetails | null>(null);
  protected readonly busy = signal(false);
  protected readonly today = formatDateFr(toIsoDate(new Date()));
  protected readonly formatDate = formatDateFr;
  protected readonly calendarUrl = googleCalendarUrl;

  /** Un rendez-vous d'un autre patient est traité comme introuvable. */
  protected readonly rdv = computed(() => {
    const d = this.details();
    return d && d.rendezVous.patientId === String(this.session.user()?.id) ? d.rendezVous : null;
  });
  protected readonly editable = computed(() => this.rdv()?.status === 'PENDING' || this.rdv()?.status === 'CONFIRMED');

  protected readonly upcoming = computed(() => { const r = this.rdv(); return !!r && isUpcoming(r); });

  constructor() { queueMicrotask(() => this.load()); }

  protected load(): void {
    this.state.set('loading');
    this.api.detailsChecked(this.id()).subscribe({
      next: (d) => {
        this.details.set(d);
        this.dir.ensure([d.rendezVous.doctorId]);
        this.state.set('ready');
      },
      error: (e: unknown) => {
        this.error.set(isApiError(e) ? e : { status: -1, title: 'Erreur', detail: 'Une erreur inattendue est survenue.' });
        this.state.set('error');
      },
    });
  }

  protected async cancel(): Promise<void> {
    const r = this.rdv();
    if (!r) return;
    const ok = await this.confirm.ask({
      title: 'Annuler ce rendez-vous ?',
      message: `Votre rendez-vous du ${formatDateFr(r.dateRendezVous)} à ${r.heureDebut} sera annulé.`,
      confirmLabel: 'Annuler le rendez-vous',
      danger: true,
    });
    if (!ok) return;
    this.busy.set(true);
    this.api.cancel(r.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.success('Rendez-vous annulé.');
        this.router.navigate(['/patient/rendez-vous']);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.toast.error(isApiError(e) ? e.detail : 'Annulation impossible.');
      },
    });
  }

  /** La date de consultation est un texte libre côté backend : on la met en forme seulement si elle est au format AAAA-MM-JJ. */
  protected consultDate(value: string): string {
    return /^\d{4}-\d{2}-\d{2}$/.test(value) ? formatDateFr(value) : value;
  }

  protected print(): void { window.print(); }
}
