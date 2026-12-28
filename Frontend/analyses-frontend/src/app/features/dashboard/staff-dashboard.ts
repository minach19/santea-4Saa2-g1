import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppointmentApi } from '../../core/api/appointment.api';
import { RendezVous } from '../../core/api/rdv.models';
import { UserApi } from '../../core/api/user.api';
import { Role, StatistiquesUsers } from '../../core/api/user.models';
import { AuthSession } from '../../core/session/auth-session';
import { toIsoDate, formatDateFr } from '../../core/util/dates';
import { roleLabel } from '../../core/util/labels';
import { IconComponent } from '../../shared/ui/icon';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { StatCardComponent } from '../../shared/ui/stat-card';
import { SectionState } from '../dossier/data/section-state';
import { compareStart, isUpcoming } from '../rendezvous/data/rdv-utils';
import { UserDirectory } from '../rendezvous/data/user-directory';
import { RdvStatusComponent } from '../rendezvous/ui/rdv-status';

const NEXT_COUNT = 6;
const ROLES: readonly Role[] = ['PATIENT', 'MEDECIN', 'NUTRITIONNISTE', 'COACH', 'PHARMACIEN', 'ADMIN'];

/**
 * Tableau de bord du personnel. Médecin : ses rendez-vous. Administration : les utilisateurs seulement.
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
  private readonly users = inject(UserApi);
  protected readonly dir = inject(UserDirectory);

  protected readonly rdvs = new SectionState<RendezVous[]>();
  protected readonly stats = new SectionState<StatistiquesUsers>();
  protected readonly formatDate = formatDateFr;

  protected readonly isAdmin = computed(() => this.area() === 'admin');
  protected readonly roles = computed(() => ROLES.map((r) => ({ label: roleLabel(r), count: this.stats.data()?.parRole[r] ?? 0 })));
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

  constructor() {
    effect(() => {
      const user = this.session.user();
      if (this.area() === 'medecin') {
        if (user) this.rdvs.load(this.appointments.byDoctor(user.id));
      } else {
        this.stats.load(this.users.statistics());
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
