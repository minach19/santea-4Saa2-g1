import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MesPatientsComponent } from './mes-patients';
import { AppointmentApi } from '../../core/api/appointment.api';
import { ResultatAnalyse } from '../../core/api/models';
import { RendezVous } from '../../core/api/rdv.models';
import { ResultatApi } from '../../core/api/resultat.api';
import { UserApi } from '../../core/api/user.api';
import { User } from '../../core/api/user.models';
import { isApiError } from '../../core/http/api-error';
import { formatDateFr } from '../../core/util/dates';
import { roleLabel, statutClass, statutLabel } from '../../core/util/labels';
import { SparklineComponent } from '../../shared/charts/sparkline';
import { EmptyStateComponent } from '../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../shared/ui/error-state';
import { IconComponent } from '../../shared/ui/icon';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { StatCardComponent } from '../../shared/ui/stat-card';
import { TabItem, TabsComponent } from '../../shared/ui/tabs';
import { TimelineComponent } from '../../shared/ui/timeline';
import { buildSeries } from '../patient/data/series';
import { isUpcoming, compareStart } from '../rendezvous/data/rdv-utils';
import { UserDirectory } from '../rendezvous/data/user-directory';
import { RdvStatusComponent } from '../rendezvous/ui/rdv-status';
import { SanteStore } from '../sante/data/sante-store';
import { streaks } from '../sante/data/sante-utils';
import { SanteHistoryComponent } from '../sante/ui/sante-history';
import { SanteTrendsComponent } from '../sante/ui/sante-trends';
import { SectionState } from './data/section-state';
import {
  ModuleTimelineItem, TIMELINE_MODULES, TimelineLinks, TimelineModule, accountItems, rdvItems, resultItems, santeItems, sortTimeline,
} from './data/timeline';

type TabId = 'chronologie' | 'profil' | 'analyses' | 'rendez-vous' | 'sante';

/**
 * Dossier patient 360° (administration et médecins) : profil, analyses, rendez-vous et santé quotidienne d'un patient,
 * avec une chronologie qui les réunit. Chaque section se charge indépendamment : si un service est arrêté,
 * les autres restent utilisables. Lecture seule ; le patient et l'onglet sont dans l'URL.
 */
@Component({
  selector: 'app-dossier',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe, DecimalPipe, RouterLink, SparklineComponent, EmptyStateComponent, ErrorStateComponent, IconComponent,
    PageHeaderComponent, StatCardComponent, TabsComponent, TimelineComponent, RdvStatusComponent, SanteHistoryComponent,
    SanteTrendsComponent, MesPatientsComponent,
  ],
  templateUrl: './dossier.html',
})
export class DossierPage {
  /** Paramètre de route :id (absent : écran de recherche) et zone (donnée de route). */
  readonly id = input<string>();
  readonly area = input.required<'admin' | 'medecin'>();

  private readonly users = inject(UserApi);
  private readonly resultatApi = inject(ResultatApi);
  private readonly appointmentApi = inject(AppointmentApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly sante = inject(SanteStore);
  protected readonly dir = inject(UserDirectory);
  private readonly params = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  protected readonly patient = new SectionState<User>();
  protected readonly results = new SectionState<ResultatAnalyse[]>();
  protected readonly rdvs = new SectionState<RendezVous[]>();
  protected readonly matches = signal<User[]>([]);
  protected readonly searchError = signal<string | null>(null);
  protected readonly searching = signal(false);
  protected readonly activeModules = signal<readonly TimelineModule[]>(TIMELINE_MODULES.map((m) => m.id));

  protected readonly modules = TIMELINE_MODULES;
  protected readonly formatDate = formatDateFr;
  protected readonly roleLabel = roleLabel;
  protected readonly statutLabel = statutLabel;
  protected readonly statutClass = statutClass;

  protected readonly patientId = computed(() => {
    const n = Number(this.id());
    return Number.isInteger(n) && n > 0 ? n : null;
  });
  protected readonly tab = computed<TabId>(() => {
    const t = this.params().get('onglet');
    return t === 'profil' || t === 'analyses' || t === 'rendez-vous' || t === 'sante' ? t : 'chronologie';
  });
  protected readonly base = computed(() => `/${this.area()}`);
  protected readonly isAdmin = computed(() => this.area() === 'admin');

  protected readonly tabs = computed<TabItem[]>(() => [
    { id: 'chronologie', label: 'Chronologie' },
    { id: 'profil', label: 'Profil' },
    { id: 'analyses', label: 'Analyses', count: this.results.data()?.length },
    { id: 'rendez-vous', label: 'Rendez-vous', count: this.rdvs.data()?.length },
    { id: 'sante', label: 'Santé quotidienne', count: this.sante.status() === 'ready' ? this.sante.journees().length : undefined },
  ]);

  private readonly links = computed<TimelineLinks>(() => ({
    resultat: this.isAdmin() ? (id) => ['/admin/resultats', String(id)] : null,
    rdv: (id) => [`/${this.area()}/rendez-vous`, id],
  }));

  protected readonly series = computed(() => buildSeries(this.results.data() ?? []));
  protected readonly rdvList = computed(() => [...(this.rdvs.data() ?? [])].sort((a, b) => compareStart(b, a)));
  protected readonly upcomingCount = computed(() => (this.rdvs.data() ?? []).filter((r) => isUpcoming(r)).length);
  protected readonly streak = computed(() => streaks(this.sante.journees()));

  protected readonly timeline = computed<ModuleTimelineItem[]>(() => {
    const active = this.activeModules();
    const items = [
      ...accountItems(this.patient.data()),
      ...resultItems(this.results.data() ?? [], this.links()),
      ...rdvItems(this.rdvs.data() ?? [], (id) => this.dir.name(id), this.links()),
      ...(this.sante.status() === 'ready' ? santeItems(this.sante.journees()) : []),
    ];
    return sortTimeline(items.filter((i) => active.includes(i.module)));
  });
  protected readonly unavailable = computed(() => {
    const names: string[] = [];
    if (this.results.status() === 'error') names.push('analyses');
    if (this.rdvs.status() === 'error') names.push('rendez-vous');
    if (this.sante.status() === 'error') names.push('santé quotidienne');
    return names;
  });

  constructor() {
    effect(() => {
      const id = this.patientId();
      this.patient.reset();
      this.results.reset();
      this.rdvs.reset();
      if (id === null) return;
      this.patient.load(this.users.getFull(id));
    });
    effect(() => {
      const p = this.patient.data();
      if (!p || p.role !== 'PATIENT') return;
      // untracked : ces appels lisent/écrivent des signaux (ex. statut du store santé) qui ne doivent pas relancer l'effet.
      untracked(() => {
        this.results.load(this.resultatApi.list({ userId: p.id }));
        this.rdvs.load(this.appointmentApi.byPatient(p.id));
        this.sante.ensureLoaded(p.id);
      });
    });
    effect(() => {
      this.dir.ensure((this.rdvs.data() ?? []).map((r) => r.doctorId));
    });
  }

  protected readonly rdvTotal = computed(() => this.rdvs.data()?.length ?? 0);

  protected spark(rows: readonly ResultatAnalyse[]): number[] { return rows.map((r) => r.valeur); }

  protected isPatient(): boolean { return this.patient.data()?.role === 'PATIENT'; }

  /** Recherche par numéro (ouvre le dossier) ou par nom (GET /api/users/recherche). */
  protected search(raw: string): void {
    const t = raw.trim();
    this.searchError.set(null);
    this.matches.set([]);
    if (!t) { this.searchError.set('Saisissez un numéro ou un nom.'); return; }
    if (/^\d+$/.test(t)) { this.router.navigate([this.base(), 'dossier', t]); return; }
    this.searching.set(true);
    this.users.search(t).subscribe({
      next: (list) => {
        this.searching.set(false);
        const patients = list.filter((u) => u.role === 'PATIENT');
        this.matches.set(patients);
        if (!patients.length) this.searchError.set('Aucun patient ne correspond à cette recherche.');
      },
      error: (e: unknown) => {
        this.searching.set(false);
        this.searchError.set(isApiError(e) ? e.detail : 'Recherche impossible.');
      },
    });
  }

  protected selectTab(id: string): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { onglet: id === 'chronologie' ? null : id }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected toggleModule(id: TimelineModule): void {
    this.activeModules.update((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));
  }

  protected reloadResults(): void {
    const p = this.patient.data();
    if (p) this.results.load(this.resultatApi.list({ userId: p.id }));
  }

  protected reloadRdvs(): void {
    const p = this.patient.data();
    if (p) this.rdvs.load(this.appointmentApi.byPatient(p.id));
  }
}
