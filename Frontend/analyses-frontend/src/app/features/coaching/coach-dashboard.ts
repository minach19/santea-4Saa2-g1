import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable, catchError, forkJoin, map, tap, throwError } from 'rxjs';
import { ApiError } from '../../core/http/api-error';
import { AuthSession } from '../../core/session/auth-session';
import { toIsoDate } from '../../core/util/dates';
import { DonutChartComponent } from '../../shared/charts/donut-chart';
import { EmptyStateComponent } from '../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../shared/ui/error-state';
import { IconComponent } from '../../shared/ui/icon';
import { HeaderStat, PageHeaderComponent } from '../../shared/ui/page-header';
import { SectionState } from '../dossier/data/section-state';
import { UserDirectory } from '../rendezvous/data/user-directory';
import { CoachingError } from './coaching-error';
import { LIBELLES_INTENSITE, LIBELLES_STATUT_PROGRAMME } from './coaching.labels';
import { ProgrammeResponse, SeanceResponse, STATUTS_PROGRAMME } from './coaching.models';
import { CoachingService } from './coaching.service';

interface CoachData { programmes: ProgrammeResponse[]; seances: SeanceResponse[] }

/** Accueil du coach : ses programmes, ses prochaines séances et ses raccourcis. */
@Component({
  selector: 'app-coach-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, DonutChartComponent, EmptyStateComponent, ErrorStateComponent, IconComponent, PageHeaderComponent],
  template: `
    <div class="page" style="--acc: var(--mod-coach)">
      <app-page-header [title]="'Bonjour, ' + firstName" subtitle="Vos programmes, vos patients et les prochaines séances en un coup d’œil."
        [crumbs]="[{ label: 'Coach' }, { label: 'Tableau de bord' }]" [stats]="stats()">
        <a class="btn btn-primary" routerLink="/coach/programmes/nouveau"><app-icon name="plus" size="sm" /> Nouveau programme</a>
        <a class="btn btn-ghost" routerLink="/coach/programmes">Tous les programmes</a>
      </app-page-header>

      @switch (data.status()) {
        @case ('error') { <app-error-state [error]="data.error()" title="Impossible de charger votre activité" (retry)="load()" /> }
        @case ('ready') {
          <div class="grid cols-main">
            <section class="card" aria-labelledby="cd-s">
              <div class="card-head"><h2 id="cd-s">Prochaines séances</h2><p>{{ upcoming().length }} affichée(s)</p></div>
              <ul class="seances">
                @for (s of upcoming(); track s.id) {
                  <li>
                    <a [routerLink]="['/coach/programmes', s.programmeId]">
                      <time><b>{{ s.datePrevue | date: 'dd' }}</b>{{ s.datePrevue | date: 'MMM' }}</time>
                      <span><strong>{{ s.titre }}</strong><small class="muted">{{ s.datePrevue | date: 'HH:mm' }} · {{ s.duree }} min · intensité {{ intensites[s.intensite] }}</small></span>
                      <app-icon name="chevron-right" size="sm" />
                    </a>
                  </li>
                } @empty { <li><app-empty-state art="chart" title="Aucune séance à venir" message="Générez le planning d’un programme pour remplir votre agenda." /></li> }
              </ul>
            </section>
            <section class="card" aria-labelledby="cd-p">
              <div class="card-head"><h2 id="cd-p">Mes programmes</h2></div>
              @if (mine().length) {
                <app-donut-chart [items]="donut()" centerLabel="programmes" />
                <ul class="progs">
                  @for (p of recent(); track p.id) { <li><a [routerLink]="['/coach/programmes', p.id]"><strong>{{ p.titre }}</strong><small class="muted">{{ dir.name('' + p.patientId) }} · {{ statuts[p.statut] }}</small></a></li> }
                </ul>
              } @else { <app-empty-state art="flask" title="Aucun programme" message="Créez un premier programme pour l’un de vos patients." /> }
            </section>
          </div>
        }
        @default { <div class="card" aria-busy="true" aria-label="Chargement"><div class="skeleton" style="height:260px"></div></div> }
      }
    </div>
  `,
  styles: `
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
    .progs { margin-top: var(--s2); }
    li a { display: flex; align-items: center; gap: 14px; padding: 10px 14px; border-radius: var(--radius); background: var(--surface-2); color: var(--text); text-decoration: none; transition: transform .2s var(--ease); }
    li a:hover { transform: translateX(3px); }
    .progs a { display: grid; gap: 2px; }
    li a > span { flex: 1; display: grid; gap: 2px; min-width: 0; }
    time { display: grid; justify-items: center; min-width: 52px; padding: 6px; border-radius: 12px; font-size: .78rem; font-weight: 600; background: color-mix(in srgb, var(--mod-coach) 16%, transparent); }
    time b { font-size: 1.2rem; line-height: 1.1; }
  `,
})
export class CoachDashboardPage {
  private readonly api = inject(CoachingService);
  private readonly me = inject(AuthSession).user();
  protected readonly dir = inject(UserDirectory);
  protected readonly firstName = this.me?.prenom ?? '';
  protected readonly intensites = LIBELLES_INTENSITE;
  protected readonly statuts = LIBELLES_STATUT_PROGRAMME;
  protected readonly data = new SectionState<CoachData>();

  protected readonly mine = computed(() => (this.data.data()?.programmes ?? []).filter((p) => p.coachId === this.me?.id));
  protected readonly recent = computed(() => [...this.mine()].sort((a, b) => b.id - a.id).slice(0, 4));
  protected readonly upcoming = computed(() => {
    const ids = new Set(this.mine().map((p) => p.id)), today = toIsoDate(new Date());
    return (this.data.data()?.seances ?? [])
      .filter((s) => ids.has(s.programmeId) && s.statut === 'PLANIFIEE' && s.datePrevue >= today)
      .sort((a, b) => a.datePrevue.localeCompare(b.datePrevue))
      .slice(0, 6);
  });
  protected readonly donut = computed(() =>
    STATUTS_PROGRAMME.map((s) => ({ label: LIBELLES_STATUT_PROGRAMME[s], value: this.mine().filter((p) => p.statut === s).length })).filter((i) => i.value > 0),
  );
  protected readonly stats = computed<HeaderStat[]>(() => {
    if (this.data.status() !== 'ready') return [];
    const ids = new Set(this.mine().map((p) => p.id));
    return [
      { label: 'Programmes en cours', value: this.mine().filter((p) => p.statut === 'EN_COURS').length },
      { label: 'Patients suivis', value: new Set(this.mine().map((p) => p.patientId)).size },
      { label: 'Séances réalisées', value: (this.data.data()?.seances ?? []).filter((s) => ids.has(s.programmeId) && s.statut === 'REALISEE').length },
    ];
  });

  constructor() { this.load(); }

  protected load(): void {
    const source: Observable<CoachData> = forkJoin([this.api.listerProgrammes(), this.api.listerSeances()]).pipe(
      map(([programmes, seances]) => ({ programmes, seances })),
      tap((d) => this.dir.ensure(d.programmes.filter((p) => p.coachId === this.me?.id).map((p) => String(p.patientId)))),
      catchError((e: CoachingError) => throwError((): ApiError => ({ status: e.status ?? -1, title: e.titre, detail: e.message }))),
    );
    this.data.load(source);
  }
}
