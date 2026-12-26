import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AppointmentApi } from '../../../core/api/appointment.api';
import { RendezVous } from '../../../core/api/rdv.models';
import { ApiError, isApiError } from '../../../core/http/api-error';
import { AuthSession } from '../../../core/session/auth-session';
import { ConfirmService } from '../../../core/ui/confirm.service';
import { ToastService } from '../../../core/ui/toast.service';
import { formatDateFr } from '../../../core/util/dates';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';
import { TabItem, TabsComponent } from '../../../shared/ui/tabs';
import { compareStart, googleCalendarUrl, isUpcoming } from '../data/rdv-utils';
import { UserDirectory } from '../data/user-directory';
import { RdvStatusComponent } from '../ui/rdv-status';

type TabId = 'avenir' | 'passes' | 'annules';

/** Rendez-vous du patient connecté, par onglet (?onglet=avenir|passes|annules). */
@Component({
  selector: 'app-patient-rdv-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, EmptyStateComponent, ErrorStateComponent, IconComponent, TabsComponent, RdvStatusComponent],
  templateUrl: './rdv-list.html',
})
export class PatientRdvListPage {
  private readonly api = inject(AppointmentApi);
  private readonly session = inject(AuthSession);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly dir = inject(UserDirectory);
  private readonly params = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly error = signal<ApiError | null>(null);
  protected readonly rows = signal<RendezVous[]>([]);
  protected readonly busyId = signal<string | null>(null);
  protected readonly formatDate = formatDateFr;
  protected readonly calendarUrl = googleCalendarUrl;
  protected readonly upcomingRdv = (r: RendezVous) => isUpcoming(r);

  protected readonly tab = computed<TabId>(() => {
    const t = this.params().get('onglet');
    return t === 'passes' || t === 'annules' ? t : 'avenir';
  });
  private readonly upcoming = computed(() => this.rows().filter((r) => isUpcoming(r)).sort(compareStart));
  private readonly cancelled = computed(() => this.rows().filter((r) => r.status === 'CANCELLED').sort((a, b) => compareStart(b, a)));
  private readonly past = computed(() => this.rows().filter((r) => r.status !== 'CANCELLED' && !isUpcoming(r)).sort((a, b) => compareStart(b, a)));
  protected readonly tabs = computed<TabItem[]>(() => [
    { id: 'avenir', label: 'À venir', count: this.upcoming().length },
    { id: 'passes', label: 'Passés', count: this.past().length },
    { id: 'annules', label: 'Annulés', count: this.cancelled().length },
  ]);
  protected readonly visible = computed(() => (this.tab() === 'avenir' ? this.upcoming() : this.tab() === 'passes' ? this.past() : this.cancelled()));

  constructor() { this.load(); }

  protected load(): void {
    const user = this.session.user();
    if (!user) return;
    this.state.set('loading');
    this.api.byPatient(user.id).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.dir.ensure(rows.map((r) => r.doctorId));
        this.state.set('ready');
      },
      error: (e: unknown) => {
        this.error.set(isApiError(e) ? e : { status: -1, title: 'Erreur', detail: 'Une erreur inattendue est survenue.' });
        this.state.set('error');
      },
    });
  }

  protected selectTab(id: string): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { onglet: id === 'avenir' ? null : id }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected async cancel(r: RendezVous): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Annuler ce rendez-vous ?',
      message: `Votre rendez-vous du ${formatDateFr(r.dateRendezVous)} à ${r.heureDebut} avec ${this.dir.name(r.doctorId)} sera annulé.`,
      confirmLabel: 'Annuler le rendez-vous',
      danger: true,
    });
    if (!ok) return;
    this.busyId.set(r.id);
    this.api.cancel(r.id).subscribe({
      next: (updated) => {
        this.busyId.set(null);
        this.rows.update((l) => l.map((x) => (x.id === updated.id ? updated : x)));
        this.toast.success('Rendez-vous annulé.');
      },
      error: (e: unknown) => {
        this.busyId.set(null);
        this.toast.error(isApiError(e) ? e.detail : 'Annulation impossible.');
      },
    });
  }
}
