import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { AppointmentApi } from '../../../core/api/appointment.api';
import { RDV_STATUSES, RendezVous, StatusRendezVous } from '../../../core/api/rdv.models';
import { ApiError, isApiError } from '../../../core/http/api-error';
import { AuthSession } from '../../../core/session/auth-session';
import { ConfirmService } from '../../../core/ui/confirm.service';
import { ToastService } from '../../../core/ui/toast.service';
import { formatDateFr, toIsoDate } from '../../../core/util/dates';
import { CalEvent, CalendarComponent } from '../../../shared/ui/calendar';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { StatCardComponent } from '../../../shared/ui/stat-card';
import { STATUS_LABEL, STATUS_TONE, compareStart, isUpcoming } from '../data/rdv-utils';
import { UserDirectory } from '../data/user-directory';
import { RdvStatusComponent } from '../ui/rdv-status';

type FilterKey = 'statut' | 'patient' | 'medecin' | 'du' | 'au' | 'vue';

/**
 * Tableau de bord des rendez-vous du personnel : calendrier (mois, semaine) et liste filtrable.
 * `scope` = 'doctor' : rendez-vous du médecin connecté ; 'all' : tous (administration, avec filtres par médecin et patient).
 * Filtres et vue sont dans l'URL.
 */
@Component({
  selector: 'app-rdv-board',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink, CalendarComponent, EmptyStateComponent, ErrorStateComponent, IconComponent, PageHeaderComponent,
    StatCardComponent, RdvStatusComponent,
  ],
  templateUrl: './rdv-board.html',
})
export class RdvBoardPage {
  /** Données de route : chemin de base du module dans la zone et périmètre des données. */
  readonly base = input.required<string>();
  readonly scope = input.required<'all' | 'doctor'>();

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
  protected readonly calView = signal<'month' | 'week'>('month');
  protected readonly cursor = signal(toIsoDate(new Date()));

  protected readonly statuses = RDV_STATUSES;
  protected readonly statusLabel = STATUS_LABEL;
  protected readonly formatDate = formatDateFr;

  protected readonly vue = computed<'calendrier' | 'liste'>(() => {
    const v = this.params().get('vue');
    return v === 'liste' || v === 'calendrier' ? v : this.scope() === 'doctor' ? 'calendrier' : 'liste';
  });
  protected readonly fStatut = computed(() => this.params().get('statut') ?? '');
  protected readonly fPatient = computed(() => this.params().get('patient') ?? '');
  protected readonly fMedecin = computed(() => this.params().get('medecin') ?? '');
  protected readonly fDu = computed(() => this.params().get('du') ?? '');
  protected readonly fAu = computed(() => this.params().get('au') ?? '');
  protected readonly hasFilters = computed(() => !!(this.fStatut() || this.fPatient() || this.fMedecin() || this.fDu() || this.fAu()));

  protected readonly filtered = computed(() =>
    this.rows()
      .filter(
        (r) =>
          (!this.fStatut() || r.status === this.fStatut()) &&
          (!this.fPatient() || r.patientId === this.fPatient().trim()) &&
          (!this.fMedecin() || r.doctorId === this.fMedecin().trim()) &&
          (!this.fDu() || r.dateRendezVous >= this.fDu()) &&
          (!this.fAu() || r.dateRendezVous <= this.fAu()),
      )
      .sort((a, b) => compareStart(b, a)),
  );

  protected readonly events = computed<CalEvent[]>(() =>
    this.filtered().map((r) => ({
      id: r.id,
      date: r.dateRendezVous,
      start: r.heureDebut,
      end: r.heureFin,
      title: this.scope() === 'doctor' ? this.dir.name(r.patientId) : `${this.dir.name(r.patientId)} · ${this.dir.name(r.doctorId)}`,
      tone: STATUS_TONE[r.status],
    })),
  );

  protected readonly stats = computed(() => {
    const today = toIsoDate(new Date());
    const rows = this.rows();
    return {
      today: rows.filter((r) => r.dateRendezVous === today && r.status !== 'CANCELLED').length,
      pending: rows.filter((r) => r.status === 'PENDING').length,
      upcoming: rows.filter((r) => isUpcoming(r)).length,
      completed: rows.filter((r) => r.status === 'COMPLETED').length,
    };
  });

  protected readonly isAdmin = computed(() => this.scope() === 'all');

  constructor() { queueMicrotask(() => this.load()); }

  protected load(): void {
    this.state.set('loading');
    const user = this.session.user();
    const request = this.scope() === 'doctor' && user ? this.api.byDoctor(user.id) : this.api.list();
    request.subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.dir.ensure(rows.flatMap((r) => [r.patientId, r.doctorId]));
        this.state.set('ready');
      },
      error: (e: unknown) => {
        this.error.set(isApiError(e) ? e : { status: -1, title: 'Erreur', detail: 'Une erreur inattendue est survenue.' });
        this.state.set('error');
      },
    });
  }

  protected setFilter(key: FilterKey, value: string): void {
    const queryParams: Params = { [key]: value.trim() === '' ? null : value };
    this.router.navigate([], { relativeTo: this.route, queryParams, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected resetFilters(): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { statut: null, patient: null, medecin: null, du: null, au: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected open(id: string): void { this.router.navigate([this.base(), id]); }

  protected openDay(iso: string): void {
    this.cursor.set(iso);
    this.calView.set('week');
  }

  protected doConfirm(r: RendezVous): void {
    this.act(r, this.api.confirm(r.id), 'Rendez-vous confirmé.');
  }

  protected async doCancel(r: RendezVous): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Annuler ce rendez-vous ?',
      message: `Le rendez-vous du ${formatDateFr(r.dateRendezVous)} à ${r.heureDebut} (${this.dir.name(r.patientId)}) sera annulé.`,
      confirmLabel: 'Annuler le rendez-vous',
      danger: true,
    });
    if (ok) this.act(r, this.api.cancel(r.id), 'Rendez-vous annulé.');
  }

  protected async doDelete(r: RendezVous): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Supprimer ce rendez-vous ?',
      message: 'Il sera supprimé définitivement. Cette action est irréversible.',
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (!ok) return;
    this.busyId.set(r.id);
    this.api.delete(r.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.rows.update((l) => l.filter((x) => x.id !== r.id));
        this.toast.success('Rendez-vous supprimé.');
      },
      error: (e: unknown) => {
        this.busyId.set(null);
        this.toast.error(isApiError(e) ? e.detail : 'Suppression impossible.');
      },
    });
  }

  protected canConfirm(s: StatusRendezVous): boolean { return s === 'PENDING'; }
  protected canCancel(s: StatusRendezVous): boolean { return s === 'PENDING' || s === 'CONFIRMED'; }

  private act(r: RendezVous, call: ReturnType<AppointmentApi['confirm']>, message: string): void {
    this.busyId.set(r.id);
    call.subscribe({
      next: (updated) => {
        this.busyId.set(null);
        this.rows.update((l) => l.map((x) => (x.id === updated.id ? updated : x)));
        this.toast.success(message);
      },
      error: (e: unknown) => {
        this.busyId.set(null);
        this.toast.error(isApiError(e) ? e.detail : 'Action impossible.');
      },
    });
  }
}
