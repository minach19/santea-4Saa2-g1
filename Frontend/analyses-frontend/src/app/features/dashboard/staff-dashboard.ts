import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AnalyseApi } from '../../core/api/analyse.api';
import { AppointmentApi } from '../../core/api/appointment.api';
import { EurekaApi, RegisteredService } from '../../core/api/eureka.api';
import { Analyse, ResultatAnalyse } from '../../core/api/models';
import { RendezVous } from '../../core/api/rdv.models';
import { ResultatApi } from '../../core/api/resultat.api';
import { UserApi } from '../../core/api/user.api';
import { StatistiquesUsers } from '../../core/api/user.models';
import { AuthSession } from '../../core/session/auth-session';
import { toIsoDate, formatDateFr } from '../../core/util/dates';
import { IconComponent } from '../../shared/ui/icon';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { StatCardComponent } from '../../shared/ui/stat-card';
import { SectionState } from '../dossier/data/section-state';
import { compareStart, isUpcoming } from '../rendezvous/data/rdv-utils';
import { UserDirectory } from '../rendezvous/data/user-directory';
import { RdvStatusComponent } from '../rendezvous/ui/rdv-status';

const NEXT_COUNT = 6;

/**
 * Tableau de bord du personnel : indicateurs de plusieurs modules calculés côté client.
 * Médecin : ses rendez-vous. Administration : utilisateurs, analyses, résultats, rendez-vous et services Eureka.
 * Chaque source se charge seule : un service arrêté n'efface pas les autres indicateurs.
 */
@Component({
  selector: 'app-staff-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, PageHeaderComponent, StatCardComponent, RdvStatusComponent],
  templateUrl: './staff-dashboard.html',
})
export class StaffDashboardPage {
  /** Donnée de route : zone. */
  readonly area = input.required<'admin' | 'medecin'>();

  private readonly session = inject(AuthSession);
  private readonly appointments = inject(AppointmentApi);
  private readonly analyseApi = inject(AnalyseApi);
  private readonly resultatApi = inject(ResultatApi);
  private readonly users = inject(UserApi);
  private readonly eureka = inject(EurekaApi);
  protected readonly dir = inject(UserDirectory);

  protected readonly rdvs = new SectionState<RendezVous[]>();
  protected readonly analyses = new SectionState<Analyse[]>();
  protected readonly results = new SectionState<ResultatAnalyse[]>();
  protected readonly stats = new SectionState<StatistiquesUsers>();
  protected readonly services = new SectionState<RegisteredService[]>();
  protected readonly formatDate = formatDateFr;

  protected readonly isAdmin = computed(() => this.area() === 'admin');
  protected readonly base = computed(() => `/${this.area()}`);
  protected readonly firstName = computed(() => this.session.user()?.prenom ?? '');

  protected readonly counts = computed(() => {
    const today = toIsoDate(new Date());
    const rows = this.rdvs.data() ?? [];
    return {
      total: rows.length,
      today: rows.filter((r) => r.dateRendezVous === today && r.status !== 'CANCELLED').length,
      pending: rows.filter((r) => r.status === 'PENDING').length,
      upcoming: rows.filter((r) => isUpcoming(r)).length,
      completed: rows.filter((r) => r.status === 'COMPLETED').length,
    };
  });
  protected readonly next = computed(() => (this.rdvs.data() ?? []).filter((r) => isUpcoming(r)).sort(compareStart).slice(0, NEXT_COUNT));
  protected readonly servicesUp = computed(() => (this.services.data() ?? []).filter((s) => s.status === 'UP').length);

  constructor() {
    effect(() => {
      const user = this.session.user();
      if (this.area() === 'medecin') {
        if (user) this.rdvs.load(this.appointments.byDoctor(user.id));
      } else {
        this.rdvs.load(this.appointments.list());
        this.analyses.load(this.analyseApi.list());
        this.results.load(this.resultatApi.list());
        this.stats.load(this.users.statistics());
        this.services.load(this.eureka.services());
      }
    });
    effect(() => this.dir.ensure(this.next().map((r) => r.patientId)));
  }

  /** Valeur d'un indicateur : le nombre quand la source a répondu, sinon un tiret. */
  protected value(section: SectionState<unknown>, count: number): number | string {
    return section.status() === 'ready' ? count : '—';
  }

  protected hint(section: SectionState<unknown>): string {
    return section.status() === 'error' ? 'Indisponible' : '';
  }
}
