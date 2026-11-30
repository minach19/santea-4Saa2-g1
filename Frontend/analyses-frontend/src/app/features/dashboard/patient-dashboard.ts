import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppointmentApi } from '../../core/api/appointment.api';
import { RendezVous } from '../../core/api/rdv.models';
import { AuthSession } from '../../core/session/auth-session';
import { formatDateFr } from '../../core/util/dates';
import { IconComponent } from '../../shared/ui/icon';
import { StatCardComponent } from '../../shared/ui/stat-card';
import { TimelineComponent } from '../../shared/ui/timeline';
import { SectionState } from '../dossier/data/section-state';
import { rdvItems, resultItems, santeItems, sortTimeline } from '../dossier/data/timeline';
import { PatientData } from '../patient/data/patient-data';
import { compareStart, isUpcoming } from '../rendezvous/data/rdv-utils';
import { UserDirectory } from '../rendezvous/data/user-directory';
import { SanteStore } from '../sante/data/sante-store';
import { streaks } from '../sante/data/sante-utils';

const RECENT_COUNT = 8;

/** Accueil du patient : indicateurs des trois modules et activité récente, calculés côté client. Chaque module peut échouer seul. */
@Component({
  selector: 'app-patient-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, StatCardComponent, TimelineComponent],
  templateUrl: './patient-dashboard.html',
})
export class PatientDashboardPage {
  private readonly session = inject(AuthSession);
  private readonly appointments = inject(AppointmentApi);
  protected readonly results = inject(PatientData);
  protected readonly sante = inject(SanteStore);
  protected readonly dir = inject(UserDirectory);
  protected readonly rdvs = new SectionState<RendezVous[]>();

  protected readonly firstName = computed(() => this.session.user()?.prenom ?? '');
  protected readonly resultsReady = computed(() => this.results.status() === 'ready');
  protected readonly lastResult = computed(() => this.results.results()[0] ?? null);
  protected readonly nextRdv = computed(() =>
    [...(this.rdvs.data() ?? [])].filter((r) => isUpcoming(r)).sort(compareStart)[0] ?? null,
  );
  protected readonly resultsHint = computed(() => {
    const r = this.lastResult();
    return r ? `Dernier le ${formatDateFr(r.dateResultat)}` : this.results.status() === 'error' ? 'Indisponible' : '';
  });
  protected readonly rdvHint = computed(() => {
    const r = this.nextRdv();
    return r ? `Prochain le ${formatDateFr(r.dateRendezVous)} à ${r.heureDebut}` : this.rdvs.status() === 'error' ? 'Indisponible' : '';
  });
  protected readonly santeHint = computed(() =>
    this.santeReady() ? `Série en cours : ${this.streak().current} j` : this.sante.status() === 'error' ? 'Indisponible' : '',
  );
  protected readonly upcomingCount = computed(() => (this.rdvs.data() ?? []).filter((r) => isUpcoming(r)).length);
  protected readonly streak = computed(() => streaks(this.sante.journees()));
  protected readonly santeReady = computed(() => this.sante.status() === 'ready');

  protected readonly recent = computed(() =>
    sortTimeline([
      ...resultItems(this.results.results(), { resultat: (id) => ['/patient/resultats', String(id)], rdv: null }),
      ...rdvItems(this.rdvs.data() ?? [], (id) => this.dir.name(id), { resultat: null, rdv: (id) => ['/patient/rendez-vous', id] }),
      ...(this.santeReady() ? santeItems(this.sante.journees()) : []),
    ]).slice(0, RECENT_COUNT),
  );

  constructor() {
    this.results.ensureLoaded();
    effect(() => {
      const id = this.session.user()?.id;
      if (id === undefined) return;
      this.rdvs.load(this.appointments.byPatient(id));
      this.sante.ensureLoaded(id);
    });
    effect(() => this.dir.ensure((this.rdvs.data() ?? []).map((r) => r.doctorId)));
  }

  protected reload(): void {
    const id = this.session.user()?.id;
    if (id === undefined) return;
    this.results.reload();
    this.rdvs.load(this.appointments.byPatient(id));
    this.sante.reload();
  }
}
