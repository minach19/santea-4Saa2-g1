import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MesPatientsApi } from '../../core/api/mes-patients.api';
import { User } from '../../core/api/user.models';
import { EmptyStateComponent } from '../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../shared/ui/error-state';
import { IconComponent } from '../../shared/ui/icon';
import { SectionState } from './data/section-state';

/** Patients du médecin connecté : rendez-vous avec lui, ou associés par l'administration. Ouvre le dossier ou le suivi de santé. */
@Component({
  selector: 'app-mes-patients',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, EmptyStateComponent, ErrorStateComponent, IconComponent],
  template: `
    <section aria-labelledby="mp-t">
      <div class="card-head"><h2 id="mp-t">Mes patients</h2>@if (list.data()?.length; as n) { <span class="badge plain info num">{{ n }}</span> }</div>
      @switch (list.status()) {
        @case ('error') { <app-error-state [error]="list.error()" title="Vos patients sont indisponibles" (retry)="load()" /> }
        @case ('ready') {
          @if (list.data()?.length) {
            <ul class="stagger">
              @for (p of list.data(); track p.id) {
                <li><a class="card" [routerLink]="page() === 'sante' ? ['/medecin/sante'] : ['/medecin/dossier', p.id]" [queryParams]="page() === 'sante' ? { patient: p.id } : null">
                  <span class="avatar" aria-hidden="true">{{ p.prenom.charAt(0) }}{{ p.nom.charAt(0) }}</span>
                  <span class="nm"><strong>{{ p.prenom }} {{ p.nom }}</strong><small class="muted">{{ p.telephone || p.email }}</small></span>
                  <app-icon name="chevron-right" size="sm" />
                </a></li>
              }
            </ul>
          } @else {
            <app-empty-state art="search" title="Aucun patient pour le moment" message="Un patient apparaît ici dès qu’il prend rendez-vous avec vous, ou quand l’administration vous l’associe." />
          }
        }
        @default { <div class="card" aria-busy="true" aria-label="Chargement"><div class="skeleton" style="height:90px"></div></div> }
      }
    </section>
  `,
  styles: `
    :host { display: block; margin-top: var(--s3); }
    ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(280px, 100%), 1fr)); gap: var(--s2); margin: 0; padding: 0; list-style: none; }
    a { display: flex; align-items: center; gap: 14px; height: 100%; color: inherit; text-decoration: none; transition: border-color .2s, transform .2s; }
    a:hover { border-color: var(--mod-users); transform: translateY(-2px); }
    .nm { flex: 1; min-width: 0; display: grid; overflow-wrap: anywhere; }
  `,
})
export class MesPatientsComponent {
  readonly page = input<'dossier' | 'sante'>('dossier');
  private readonly api = inject(MesPatientsApi);
  protected readonly list = new SectionState<User[]>();
  constructor() { this.load(); }
  protected load(): void { this.list.load(this.api.list()); }
}
