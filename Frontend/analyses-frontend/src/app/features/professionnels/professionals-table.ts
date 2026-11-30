import { ChangeDetectionStrategy, Component, computed, inject, input, effect } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UserApi } from '../../core/api/user.api';
import { Role, User } from '../../core/api/user.models';
import { statutClass, statutLabel } from '../../core/util/labels';
import { formatDateFr } from '../../core/util/dates';
import { EmptyStateComponent } from '../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../shared/ui/error-state';
import { IconComponent } from '../../shared/ui/icon';
import { StatCardComponent } from '../../shared/ui/stat-card';
import { SectionState } from '../dossier/data/section-state';

@Component({
  selector: 'app-professionals-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, EmptyStateComponent, ErrorStateComponent, IconComponent, StatCardComponent],
  template: `
    @switch (state.status()) {
      @case ('error') { <app-error-state [error]="state.error()" title="Impossible de charger l’annuaire" (retry)="load()" /> }
      @case ('ready') {
        <div class="grid cols-4 stagger" style="margin-bottom:var(--s3)">
          <app-stat-card label="Professionnels" [value]="users().length" [icon]="icon()" [accent]="accent()" />
          <app-stat-card label="Actifs" [value]="actifs()" icon="check" accent="var(--mod-sante)" />
          <app-stat-card label="Suspendus" [value]="users().length - actifs()" icon="alert" accent="var(--mod-rdv)" />
        </div>
        @if (users().length === 0) {
          <app-empty-state art="search" [title]="emptyTitle()" [message]="emptyMessage()" />
        } @else {
          <div class="table-wrap">
            <table class="table">
              <caption class="sr-only">Annuaire des professionnels</caption>
              <thead>
                <tr>
                  <th scope="col">Professionnel</th><th scope="col">Spécialité</th><th scope="col">Statut</th>
                  <th scope="col">Dernière activité</th><th scope="col">Inscrit le</th>
                  @if (adminLinks()) { <th scope="col"><span class="sr-only">Ouvrir</span></th> }
                </tr>
              </thead>
              <tbody>
                @for (u of users(); track u.id) {
                  <tr>
                    <td>
                      <span class="who">
                        <span class="avatar" aria-hidden="true">{{ u.prenom.charAt(0) }}{{ u.nom.charAt(0) }}</span>
                        <span><strong>{{ u.prenom }} {{ u.nom }}</strong><small class="muted">n° {{ u.id }}</small></span>
                      </span>
                    </td>
                    <td>{{ u.specialite || '—' }}</td>
                    <td><span [class]="'badge ' + statutClass(u.statut)">{{ statutLabel(u.statut) }}</span></td>
                    <td class="num">{{ day(u.derniereActivite) }}</td>
                    <td class="num">{{ day(u.dateCreation) }}</td>
                    @if (adminLinks()) {
                      <td><a class="btn btn-ghost btn-sm" [routerLink]="['/admin/utilisateurs', u.id]" [attr.aria-label]="'Ouvrir le compte de ' + u.prenom + ' ' + u.nom">Ouvrir <app-icon name="chevron-right" size="sm" /></a></td>
                    }
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      }
      @default { <div class="card" aria-busy="true" aria-label="Chargement"><div class="skeleton" style="height:200px"></div></div> }
    }
  `,
  styles: `
    :host { display: block; }
    .who { display: flex; align-items: center; gap: var(--s1); }
    .who small { display: block; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  `,
})
export class ProfessionalsTableComponent {
  readonly role = input.required<Role>();
  readonly icon = input('users');
  readonly accent = input('var(--primary)');
  readonly emptyTitle = input('Aucun professionnel');
  readonly emptyMessage = input('Les professionnels apparaîtront ici.');
  readonly adminLinks = input(false);

  private readonly api = inject(UserApi);
  protected readonly state = new SectionState<User[]>();
  protected readonly users = computed(() => this.state.data() ?? []);
  protected readonly actifs = computed(() => this.users().filter((u) => u.statut === 'ACTIF').length);
  protected readonly statutLabel = statutLabel;
  protected readonly statutClass = statutClass;

  constructor() {
    effect(() => {
      this.role();
      this.load();
    });
  }

  protected load(): void {
    this.state.load(this.api.list(this.role()));
  }

  protected day(value: string | null): string {
    return value ? formatDateFr(value.slice(0, 10)) : '—';
  }
}
