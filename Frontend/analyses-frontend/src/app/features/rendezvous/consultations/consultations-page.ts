import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable, catchError, forkJoin, from, map, mergeMap, of, switchMap, toArray } from 'rxjs';
import { AppointmentApi } from '../../../core/api/appointment.api';
import { Consultation } from '../../../core/api/rdv.models';
import { RdvNutritionApi } from '../../../core/api/rdv-nutrition.api';
import { AuthSession } from '../../../core/session/auth-session';
import { formatDateFr } from '../../../core/util/dates';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';
import { HeaderStat, PageHeaderComponent } from '../../../shared/ui/page-header';
import { SectionState } from '../../dossier/data/section-state';
import { UserDirectory } from '../data/user-directory';

interface Report {
  consultation: Consultation;
  /** Personne en face : le soignant pour un patient, le patient pour un médecin. */
  personId: string;
  nutrition: boolean;
  motif: string;
  link: string[];
}
interface Source { reports: Report[]; failed: boolean }

/** Comptes rendus de consultation : ceux du patient (médecin et nutritionniste) ou ceux rédigés par le médecin. */
@Component({
  selector: 'app-consultations-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, EmptyStateComponent, ErrorStateComponent, IconComponent, PageHeaderComponent],
  template: `
    <div class="page" style="--acc: var(--mod-rdv)">
      <app-page-header [title]="patient() ? 'Mes consultations' : 'Consultations'"
        [subtitle]="patient() ? 'Les comptes rendus et les conseils de vos soignants.' : 'Les comptes rendus rédigés pour vos patients.'"
        [crumbs]="[patient() ? { label: 'Accueil', link: '/patient' } : { label: 'Médecin', link: '/medecin' }, { label: 'Rendez-vous', link: rdvLink() }, { label: 'Consultations' }]" [stats]="stats()" />

      @switch (state.status()) {
        @case ('error') { <app-error-state [error]="state.error()" title="Consultations indisponibles" (retry)="load()" /> }
        @case ('ready') {
          @if (state.data()?.failed) { <p class="banner warning" role="status"><app-icon name="alert" size="sm" /> <span>Une partie des comptes rendus est momentanément indisponible.</span></p> }
          @if (reports().length === 0) {
            <app-empty-state art="chart" title="Aucune consultation" [message]="patient() ? 'Les comptes rendus apparaîtront ici après vos rendez-vous.' : 'Rédigez un compte rendu depuis un rendez-vous confirmé.'" />
          } @else {
            <label class="finder"><app-icon name="search" size="sm" /><input type="search" placeholder="Nom, diagnostic, conseil…" aria-label="Rechercher une consultation" [value]="query()" (input)="query.set($any($event.target).value)" /></label>
            @if (visible().length === 0) { <app-empty-state art="search" title="Aucun résultat" message="Essayez un autre mot." /> }
            <ul class="list">
              @for (r of visible(); track r.consultation.id) {
                <li class="card" [style.--c]="r.nutrition ? 'var(--mod-nutrition)' : 'var(--mod-rdv)'">
                  <header>
                    <span class="ic"><app-icon [name]="r.nutrition ? 'leaf' : 'activity'" /></span>
                    <div class="nm"><strong>{{ dir.name(r.personId) }}</strong><span class="muted">{{ r.motif }}</span></div>
                    <div class="when"><strong class="num">{{ day(r.consultation.dateConsultation) }}</strong><span class="muted num">{{ r.consultation.duree }} min</span></div>
                  </header>
                  <dl>
                    <div><dt>{{ r.nutrition ? 'Bilan nutritionnel' : 'Diagnostic' }}</dt><dd>{{ r.consultation.diagnostic || '—' }}</dd></div>
                    <div><dt>Observations</dt><dd>{{ r.consultation.observations || '—' }}</dd></div>
                    <div class="reco"><dt>Recommandations</dt><dd>{{ r.consultation.recommandations || '—' }}</dd></div>
                  </dl>
                  <a class="btn btn-ghost btn-sm" [routerLink]="r.link">Voir le rendez-vous <app-icon name="chevron-right" size="sm" /></a>
                </li>
              }
            </ul>
          }
        }
        @default { <div class="card" aria-busy="true" aria-label="Chargement"><div class="skeleton" style="height:180px"></div></div> }
      }
    </div>
  `,
  styles: `
    .finder { display: flex; align-items: center; gap: 10px; max-width: 420px; height: 46px; margin-bottom: var(--s3); padding: 0 16px; border: 1.5px solid var(--border); border-radius: 999px; background: var(--surface); color: var(--muted); }
    .finder:focus-within { border-color: var(--mod-rdv); }
    .finder input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--text); font: inherit; }
    .list { display: grid; gap: var(--s2); margin: 0; padding: 0; list-style: none; }
    .list li { display: grid; gap: var(--s2); border-top: 3px solid var(--c); }
    header { display: flex; align-items: center; gap: 14px; }
    .ic { display: grid; place-items: center; flex: none; width: 46px; height: 46px; border-radius: 14px; color: var(--c); background: color-mix(in srgb, var(--c) 14%, transparent); }
    .nm { flex: 1; min-width: 0; display: grid; overflow-wrap: anywhere; }
    .when { display: grid; justify-items: end; text-align: right; }
    dl { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin: 0; }
    dl div { padding: 14px 16px; border-radius: 14px; background: var(--surface-2); }
    dl .reco { background: color-mix(in srgb, var(--c) 10%, transparent); }
    dt { margin-bottom: 4px; color: var(--muted); font-size: .8rem; font-weight: 650; }
    dd { margin: 0; overflow-wrap: anywhere; white-space: pre-line; }
    li > .btn { justify-self: end; }
    @media (max-width: 860px) { dl { grid-template-columns: 1fr; } }
  `,
})
export class ConsultationsPage {
  readonly mode = input.required<'patient' | 'medecin'>();
  protected readonly patient = computed(() => this.mode() === 'patient');
  protected readonly rdvLink = computed(() => `/${this.mode()}/rendez-vous`);

  private readonly medical = inject(AppointmentApi);
  private readonly nutrition = inject(RdvNutritionApi);
  private readonly meId = inject(AuthSession).user()?.id ?? 0;
  protected readonly dir = inject(UserDirectory);
  protected readonly state = new SectionState<Source>();
  protected readonly query = signal('');
  protected readonly day = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? formatDateFr(d) : d);

  protected readonly reports = computed(() => [...(this.state.data()?.reports ?? [])].sort((a, b) => b.consultation.dateConsultation.localeCompare(a.consultation.dateConsultation)));
  protected readonly visible = computed(() => {
    const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const q = plain(this.query().trim());
    return this.reports().filter(({ consultation: c, personId, motif }) => !q || plain([this.dir.name(personId), motif, c.diagnostic, c.observations, c.recommandations].join(' ')).includes(q));
  });
  protected readonly stats = computed<HeaderStat[]>(() => {
    const l = this.reports();
    return l.length ? [{ label: l.length > 1 ? 'Comptes rendus' : 'Compte rendu', value: l.length }, { label: this.patient() ? 'Soignants' : 'Patients', value: new Set(l.map((r) => r.personId)).size }] : [];
  });

  ngOnInit(): void { this.load(); }

  protected load(): void {
    if (!this.patient()) { this.state.load(this.fromMedical()); return; }
    // Deux services indépendants : l'un peut manquer sans cacher les comptes rendus de l'autre.
    const safe = (s: Observable<Source>) => s.pipe(catchError((error: unknown) => of({ reports: [] as Report[], failed: true, error })));
    this.state.load(
      forkJoin([safe(this.fromMedical()), safe(this.fromNutrition())]).pipe(
        map(([a, b]) => {
          if ('error' in a && 'error' in b) throw a.error;
          return { reports: [...a.reports, ...b.reports], failed: a.failed || b.failed };
        }),
      ),
    );
  }

  private fromMedical(): Observable<Source> {
    return (this.patient() ? this.medical.byPatient(this.meId) : this.medical.byDoctor(this.meId)).pipe(
      switchMap((l) => this.collect(l.filter((r) => r.status === 'COMPLETED'), (id) => this.medical.details(id), (r) => ({
        personId: this.patient() ? r.doctorId : r.patientId, nutrition: false, motif: r.motif, link: [this.rdvLink(), r.id],
      }))),
    );
  }

  private fromNutrition(): Observable<Source> {
    return this.nutrition.ofPatient(this.meId).pipe(
      switchMap((l) => this.collect(l.filter((r) => r.status === 'COMPLETED'), (id) => this.nutrition.details(id), (r) => ({
        personId: r.nutritionistId, nutrition: true, motif: r.motif, link: ['/patient/rendez-vous/nutrition'],
      }))),
    );
  }

  private collect<R extends { id: string }>(rdvs: R[], details: (id: string) => Observable<{ consultation: Consultation | null }>, describe: (r: R) => Omit<Report, 'consultation'>): Observable<Source> {
    return from(rdvs).pipe(
      mergeMap((r) => details(r.id).pipe(map((d) => ({ r, c: d.consultation, failed: false })), catchError(() => of({ r, c: null, failed: true }))), 6),
      toArray(),
      map((rows) => {
        const reports = rows.flatMap(({ r, c }) => (c ? [{ consultation: c, ...describe(r) }] : []));
        this.dir.ensure(reports.map((x) => x.personId));
        return { reports, failed: rows.some((x) => x.failed) };
      }),
    );
  }
}
