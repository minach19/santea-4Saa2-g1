import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MonCoachingApi } from '../../../core/api/mon-coaching.api';
import { UserApi } from '../../../core/api/user.api';
import { User } from '../../../core/api/user.models';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { StatCardComponent } from '../../../shared/ui/stat-card';
import { SectionState } from '../../dossier/data/section-state';
import { LIBELLES_INTENSITE, LIBELLES_NIVEAU, LIBELLES_STATUT_PROGRAMME, LIBELLES_STATUT_SEANCE } from '../coaching.labels';
import { ProgrammeDetailResponse, SeanceResponse, StatutProgramme, StatutSeance } from '../coaching.models';
import { dateFr, heureFr, periodeFr } from '../shared/dates';

const TON: Record<StatutProgramme | StatutSeance, string> = {
  EN_PREPARATION: 'warning', EN_COURS: 'success', TERMINE: 'info', ANNULE: 'danger',
  PLANIFIEE: 'warning', REALISEE: 'success', ANNULEE: 'danger',
};

/** Espace patient : ses programmes sportifs, ses séances et les coachs de la plateforme. */
@Component({
  selector: 'app-mon-coaching',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EmptyStateComponent, ErrorStateComponent, IconComponent, PageHeaderComponent, StatCardComponent],
  template: `
    <div class="pt-page" style="--acc: var(--mod-coach)">
      <app-page-header title="Mon coach sportif" subtitle="Vos programmes, vos prochaines séances et les coachs de SANTÉA."
        [crumbs]="[{ label: 'Accueil', link: '/patient' }, { label: 'Coach sportif' }]" />

      @switch (programmes.status()) {
        @case ('error') { <app-error-state [error]="programmes.error()" title="Impossible de charger vos programmes" (retry)="loadProgrammes()" /> }
        @case ('ready') {
          @if (liste().length === 0) {
            <app-empty-state art="chart" title="Aucun programme sportif"
              message="Votre coach n’a pas encore créé de programme pour vous. Il apparaîtra ici avec vos séances." />
          } @else {
            <div class="grid stagger indic">
              <app-stat-card label="Programmes en cours" [value]="enCours()" icon="dumbbell" accent="var(--mod-coach)" />
              <app-stat-card label="Séances réalisées" [value]="realisees()" icon="check" accent="var(--mod-sante)" />
              <app-stat-card label="Prochaine séance" [value]="prochaine() ? date(prochaine()!.datePrevue) : '—'" icon="calendar" accent="var(--mod-rdv)"
                [hint]="prochaine() ? prochaine()!.titre + ' à ' + heure(prochaine()!.datePrevue) : 'Aucune séance à venir'" />
            </div>

            @for (d of liste(); track d.programme.id) {
              <article class="card prog" [attr.aria-labelledby]="'prog-' + d.programme.id">
                <div class="card-head">
                  <h2 [id]="'prog-' + d.programme.id">{{ d.programme.titre }}</h2>
                  <span [class]="'badge ' + ton[d.programme.statut]">{{ statutProgramme[d.programme.statut] }}</span>
                </div>
                <dl>
                  <div><dt>Objectif</dt><dd>{{ d.programme.objectifSportif }}</dd></div>
                  <div><dt>Coach</dt><dd>{{ coach(d.programme.coachId) }}</dd></div>
                  <div><dt>Niveau</dt><dd>{{ niveau[d.programme.niveau] }}</dd></div>
                  <div><dt>Période</dt><dd>{{ periode(d.programme.dateDebut, d.programme.dateFin) }}</dd></div>
                </dl>
                @if (d.programme.description) { <p class="desc">{{ d.programme.description }}</p> }

                @if (d.seances.length) {
                  <div class="avance">
                    <span>{{ avancement(d).faites }} séance(s) réalisée(s) sur {{ avancement(d).total }}</span>
                    <progress [value]="avancement(d).faites" [max]="avancement(d).total || 1" [attr.aria-label]="'Avancement de ' + d.programme.titre"></progress>
                  </div>
                  <details [open]="d.programme.statut === 'EN_COURS'">
                    <summary>Séances ({{ d.seances.length }})</summary>
                    <ul class="seances">
                      @for (s of d.seances; track s.id) {
                        <li>
                          <span class="quand"><strong>{{ date(s.datePrevue) }}</strong><small>{{ heure(s.datePrevue) }}</small></span>
                          <span class="quoi"><strong>{{ s.titre }}</strong><small>{{ s.duree }} min · intensité {{ intensite[s.intensite] }}</small>
                            @if (s.description) { <small>{{ s.description }}</small> }</span>
                          <span [class]="'badge ' + ton[s.statut]">{{ statutSeance[s.statut] }}</span>
                        </li>
                      }
                    </ul>
                  </details>
                } @else {
                  <p class="muted">Aucune séance planifiée pour l’instant.</p>
                }
              </article>
            }
          }
        }
        @default { <div class="card" aria-busy="true" aria-label="Chargement"><div class="skeleton" style="height:220px"></div></div> }
      }

      <section class="card annuaire" aria-labelledby="mc-coachs">
        <div class="card-head"><h2 id="mc-coachs">Les coachs de SANTÉA</h2><p>Annuaire de la plateforme</p></div>
        @switch (coachs.status()) {
          @case ('error') { <app-error-state [error]="coachs.error()" title="Annuaire indisponible" (retry)="loadCoachs()" /> }
          @case ('ready') {
            <ul class="pros">
              @for (u of actifs(); track u.id) {
                <li>
                  <span class="avatar" aria-hidden="true">{{ u.prenom.charAt(0) }}{{ u.nom.charAt(0) }}</span>
                  <div><strong>{{ u.prenom }} {{ u.nom }}</strong><p class="muted">{{ u.specialite || 'Coach sportif' }}</p></div>
                </li>
              } @empty { <li class="muted">Aucun coach n’est encore inscrit sur la plateforme.</li> }
            </ul>
          }
          @default { <div class="skeleton" style="height:80px" aria-busy="true"></div> }
        }
      </section>

      <p class="pt-note"><app-icon name="info" size="sm" /> <span>En cas de douleur ou de malaise pendant une séance, arrêtez-vous et contactez votre médecin.</span></p>
    </div>
  `,
  styles: `
    .indic { grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
    .grid, .prog { margin-bottom: var(--s3); }
    .annuaire { margin: var(--s4) 0 var(--s3); }
    h2 { overflow-wrap: anywhere; }
    dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: var(--s2); margin: 0 0 var(--s2); }
    dt { color: var(--muted); font-size: .82rem; }
    dd { margin: 2px 0 0; font-weight: 600; overflow-wrap: anywhere; }
    .desc { margin: 0 0 var(--s2); }
    .avance { display: grid; gap: 6px; margin-bottom: var(--s2); font-size: .9rem; }
    progress { width: 100%; height: 8px; border: 0; border-radius: 99px; overflow: hidden; background: var(--surface-2); accent-color: var(--mod-coach); }
    progress::-webkit-progress-bar { background: var(--surface-2); }
    progress::-webkit-progress-value { background: var(--mod-coach); border-radius: 99px; }
    progress::-moz-progress-bar { background: var(--mod-coach); }
    summary { min-height: 40px; display: list-item; line-height: 40px; font-weight: 600; cursor: pointer; }
    .seances, .pros { list-style: none; margin: 0; padding: 0; }
    .seances li { display: flex; align-items: center; gap: var(--s2); padding: 12px 0; border-top: 1px solid var(--border); }
    .seances small { display: block; color: var(--muted); font-size: .85rem; }
    .quand { flex: none; width: 96px; }
    .quoi { flex: 1; min-width: 0; overflow-wrap: anywhere; }
    .seances .badge { flex: none; }
    .pros { display: grid; gap: var(--s2); grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); }
    .pros li { display: flex; align-items: center; gap: var(--s1); padding: var(--s2); border: 1px solid var(--border); border-radius: var(--radius); }
    .pros p { margin: 0; font-size: .9rem; }
    @media (max-width: 560px) { .seances li { flex-wrap: wrap; } }
  `,
})
export class MonCoachingPage {
  private readonly api = inject(MonCoachingApi);
  private readonly users = inject(UserApi);

  protected readonly programmes = new SectionState<ProgrammeDetailResponse[]>();
  protected readonly coachs = new SectionState<User[]>();
  protected readonly liste = computed(() => this.programmes.data() ?? []);
  protected readonly actifs = computed(() => (this.coachs.data() ?? []).filter((u) => u.statut === 'ACTIF'));

  protected readonly enCours = computed(() => this.liste().filter((d) => d.programme.statut === 'EN_COURS').length);
  protected readonly realisees = computed(() => this.seances().filter((s) => s.statut === 'REALISEE').length);
  protected readonly prochaine = computed<SeanceResponse | null>(() => {
    const maintenant = localIso();
    return this.liste()
      .filter((d) => d.programme.statut === 'EN_COURS' || d.programme.statut === 'EN_PREPARATION')
      .flatMap((d) => d.seances)
      .filter((s) => s.statut === 'PLANIFIEE' && s.datePrevue >= maintenant)
      .sort((a, b) => a.datePrevue.localeCompare(b.datePrevue))[0] ?? null;
  });
  private readonly seances = computed(() => this.liste().flatMap((d) => d.seances));

  protected readonly ton = TON;
  protected readonly statutProgramme = LIBELLES_STATUT_PROGRAMME;
  protected readonly statutSeance = LIBELLES_STATUT_SEANCE;
  protected readonly niveau = LIBELLES_NIVEAU;
  protected readonly intensite = LIBELLES_INTENSITE;
  protected readonly date = dateFr;
  protected readonly heure = heureFr;
  protected readonly periode = periodeFr;

  constructor() {
    this.loadProgrammes();
    this.loadCoachs();
  }

  protected loadProgrammes(): void { this.programmes.load(this.api.programmes()); }
  protected loadCoachs(): void { this.coachs.load(this.users.list('COACH')); }

  protected coach(id: number): string {
    const u = this.coachs.data()?.find((c) => c.id === id);
    return u ? `${u.prenom} ${u.nom}` : 'Coach SANTÉA';
  }

  protected avancement(d: ProgrammeDetailResponse): { faites: number; total: number } {
    return {
      faites: d.seances.filter((s) => s.statut === 'REALISEE').length,
      total: d.seances.filter((s) => s.statut !== 'ANNULEE').length,
    };
  }
}

/** Heure locale au format du backend, sans fuseau : AAAA-MM-JJTHH:MM:SS. */
function localIso(): string {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 19);
}
